import type { QueueItemDto, RepeatMode } from '@renderer/api/types'
import type { AudioFacade } from '@renderer/audio/AudioFacade'
import type { PlayableItem } from '@renderer/audio/types'
import { uk } from '@renderer/ui/strings'
import type { LocalTrack } from '@shared/types'
import type { PlaybackQueue, QueueEntry } from './PlaybackQueue'
import { PlayerMemento, toQueueItem } from './PlayerMemento'

/** What the controller needs from the audio facade (a fake in tests). */
export type PlayerAudio = Pick<
  AudioFacade,
  'load' | 'play' | 'pause' | 'stop' | 'seek' | 'setVolume' | 'on' | 'position' | 'duration' | 'playing' | 'volume'
>

export interface PlayerControllerDeps {
  facade: PlayerAudio
  queue: PlaybackQueue
  recordListen: (trackId: string, listenedSec: number) => Promise<void>
  notify: (message: string) => void
  /**
   * Whether the server answers. Asked when a catalog track cannot be played: a stopped server makes every
   * stream fail the same way, which must not look like a list of broken files.
   */
  serverReachable?: () => Promise<boolean>
}

export interface PlayerViewState {
  current: QueueEntry | null
  playing: boolean
  positionSec: number
  durationSec: number
  volume: number
  shuffle: boolean
  repeat: RepeatMode
}

/** "Попередній" within this many seconds goes to the previous track; later it restarts the current one. */
const RESTART_THRESHOLD_SEC = 3
const NEXT_REPEAT: Record<RepeatMode, RepeatMode> = { OFF: 'ALL', ALL: 'ONE', ONE: 'OFF' }
/** Restoring a long queue asks the server about its tracks a few at a time, not all at once. */
const RESOLVE_CONCURRENCY = 6

async function mapLimited<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array<R>(items.length)
  let next = 0
  const worker = async () => {
    while (next < items.length) {
      const i = next++
      results[i] = await fn(items[i] as T)
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker))
  return results
}

/**
 * The player's brain: ties the queue (what to play) to the audio facade (how to play it). Every button, hotkey
 * and media key ends up in one of its methods through a PlayerCommand.
 *
 * When a catalog track is left (ended, next, previous, new list) the listened seconds go to the server's
 * history (ФВ-28); a failure there never disturbs playback.
 */
export class PlayerController {
  private snapshot: PlayerViewState
  private readonly listeners = new Set<() => void>()
  /** Number of the latest startCurrent: an older one that fails was superseded, not broken. */
  private startSeq = 0
  /** A start is loading or waiting for play(): its own catch reports a failure, not the media error event. */
  private starting = false

  constructor(private readonly deps: PlayerControllerDeps) {
    this.snapshot = this.read()
    const { facade, queue } = deps
    facade.on('timeupdate', () => this.emit())
    facade.on('playing', () => this.emit())
    facade.on('ended', () => void this.onEnded())
    facade.on('error', (e) => {
      if (e.kind === 'unsupported') {
        if (!this.starting) void this.onBroken()
      } else {
        deps.notify(uk.connectionLost)
        this.emit()
      }
    })
    queue.onChange(() => this.emit())
  }

  get state(): PlayerViewState {
    return this.snapshot
  }

  get queue(): PlaybackQueue {
    return this.deps.queue
  }

  async playList(items: PlayableItem[], start: number): Promise<void> {
    this.recordCurrent()
    this.deps.queue.setList(items, start)
    await this.startCurrent()
  }

  async playPause(): Promise<void> {
    const { facade, queue } = this.deps
    if (!queue.current) {
      return
    }
    if (facade.playing) {
      facade.pause()
    } else {
      await facade.play()
    }
    this.emit()
  }

  /** Rewinds to the start and pauses; the track stays current. */
  stop(): void {
    this.deps.facade.pause()
    this.deps.facade.seek(0)
    this.emit()
  }

  async next(): Promise<void> {
    this.recordCurrent()
    this.deps.queue.advance('skip')
    await this.startCurrent()
  }

  async previous(): Promise<void> {
    const { facade, queue } = this.deps
    if (facade.position > RESTART_THRESHOLD_SEC) {
      facade.seek(0)
      this.emit()
      return
    }
    const current = queue.current
    if (!queue.back()) {
      facade.seek(0)
      this.emit()
      return
    }
    this.recordEntry(current, facade.position)
    await this.startCurrent()
  }

  seek(sec: number): void {
    this.deps.facade.seek(sec)
    this.emit()
  }

  setVolume(v: number): void {
    this.deps.facade.setVolume(v)
    this.emit()
  }

  toggleShuffle(): void {
    this.deps.queue.setShuffle(!this.deps.queue.shuffleOn)
  }

  cycleRepeat(): void {
    this.deps.queue.setRepeat(NEXT_REPEAT[this.deps.queue.repeatMode])
  }

  /**
   * After logout catalog tracks cannot be streamed: they leave the queue, and if one is playing it stops.
   * A local file keeps playing.
   */
  /** Shows the current version of local tracks (renamed in the library) in the player and the queue. */
  updateLocalTracks(lookup: (path: string) => LocalTrack | undefined): void {
    this.deps.queue.replaceItems((item) => {
      if (item.kind !== 'LOCAL') return item
      const track = lookup(item.track.path)
      return track && track !== item.track ? { kind: 'LOCAL', track } : item
    })
    this.emit()
  }

  dropCatalogItems(): void {
    const { facade, queue } = this.deps
    if (queue.current?.item.kind === 'CATALOG') {
      facade.stop()
    }
    queue.retain((item) => item.kind === 'LOCAL')
    this.emit()
  }

  /**
   * Snapshot of what plays (list, up-next queue, current track, position, volume, modes) for saving on exit. A track
   * queued with "Відтворити наступним" that is playing right now is kept as the first item.
   */
  createMemento(): PlayerMemento {
    const { facade, queue } = this.deps
    const list = queue.list
    const current = queue.current
    let items = list.map((e) => toQueueItem(e.item))
    let currentIndex = current ? list.indexOf(current) : 0
    if (current && currentIndex < 0) {
      items = [toQueueItem(current.item), ...items]
      currentIndex = 0
    }
    return PlayerMemento.capture({
      items,
      upNext: queue.upNext.map((e) => toQueueItem(e.item)),
      currentIndex,
      positionSec: current ? facade.position : 0,
      volume: facade.volume,
      shuffle: queue.shuffleOn,
      repeat: queue.repeatMode
    })
  }

  /**
   * Puts the player back as the memento describes, paused at the saved position. Items that no longer exist
   * (`resolve` gives null: a deleted catalog track, a missing local file) are skipped.
   */
  async restore(m: PlayerMemento, resolve: (item: QueueItemDto) => Promise<PlayableItem | null>): Promise<void> {
    const { facade, queue } = this.deps
    const saved = PlayerMemento.read(m)
    const resolveAll = (dtos: QueueItemDto[]) =>
      mapLimited(dtos, RESOLVE_CONCURRENCY, (dto) => resolve(dto).catch(() => null))
    const [resolved, upNext] = await Promise.all([resolveAll(saved.items), resolveAll(saved.upNext)])
    const items: PlayableItem[] = []
    let start = -1
    resolved.forEach((item, i) => {
      if (item) {
        if (i === saved.currentIndex) start = items.length
        items.push(item)
      }
    })
    facade.setVolume(saved.volume)
    queue.setShuffle(saved.shuffle)
    queue.setRepeat(saved.repeat)
    queue.setList(items, Math.max(start, 0))
    queue.addToQueue(upNext.filter((item): item is PlayableItem => item !== null))
    const entry = queue.current
    if (entry) {
      try {
        await facade.load(entry.item, start >= 0 ? saved.positionSec : 0)
      } catch {
        // shown when the user presses play
      }
    }
    this.emit()
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /**
   * Loads and plays the queue's current entry; one that cannot be loaded is reported and skipped. A start that
   * is interrupted (another track started, or pause pressed while the track still buffers) is not an error.
   */
  protected async startCurrent(): Promise<void> {
    const { facade, queue } = this.deps
    const start = ++this.startSeq
    for (let attempts = 0; attempts <= queue.list.length + queue.upNext.length; attempts++) {
      const entry = queue.current
      if (!entry) {
        facade.stop()
        this.emit()
        return
      }
      try {
        this.starting = true
        await facade.load(entry.item)
        await facade.play()
        this.emit()
        return
      } catch (e) {
        if (start !== this.startSeq || isAbort(e)) {
          this.emit()
          return
        }
        if (await this.serverDown(entry)) {
          if (start === this.startSeq) this.stopForServer()
          return
        }
        this.deps.notify(uk.unsupportedFormat)
        queue.advance('skip')
      } finally {
        if (start === this.startSeq) this.starting = false
      }
    }
    facade.stop()
    this.emit()
  }

  /** The playing track broke (not during a start): a stopped server pauses once, a broken file is skipped. */
  private async onBroken(): Promise<void> {
    const entry = this.deps.queue.current
    if (!entry) return
    if (await this.serverDown(entry)) {
      this.stopForServer()
      return
    }
    if (this.deps.queue.current !== entry) return
    this.deps.notify(uk.unsupportedFormat)
    await this.next()
  }

  private async serverDown(entry: QueueEntry): Promise<boolean> {
    if (entry.item.kind !== 'CATALOG' || !this.deps.serverReachable) return false
    return !(await this.deps.serverReachable().catch(() => false))
  }

  private stopForServer(): void {
    this.deps.facade.pause()
    this.deps.notify(uk.connectionLost)
    this.emit()
  }

  private async onEnded(): Promise<void> {
    const { facade, queue } = this.deps
    this.recordEntry(queue.current, facade.duration || facade.position)
    queue.advance('ended')
    await this.startCurrent()
  }

  private recordCurrent(): void {
    this.recordEntry(this.deps.queue.current, this.deps.facade.position)
  }

  private recordEntry(entry: QueueEntry | null, listenedSec: number): void {
    if (entry?.item.kind !== 'CATALOG' || listenedSec < 1) {
      return
    }
    this.deps.recordListen(entry.item.track.id, Math.round(listenedSec)).catch(() => {
      // offline or the track is gone: history is best effort
    })
  }

  private read(): PlayerViewState {
    const { facade, queue } = this.deps
    return {
      current: queue.current,
      playing: facade.playing,
      positionSec: facade.position,
      durationSec: facade.duration,
      volume: facade.volume,
      shuffle: queue.shuffleOn,
      repeat: queue.repeatMode
    }
  }

  protected emit(): void {
    this.snapshot = this.read()
    this.listeners.forEach((cb) => cb())
  }
}

/** The browser's "play() was interrupted by a new load request / by pause()". */
function isAbort(e: unknown): boolean {
  // a DOMException, which is not an Error subclass in every runtime
  return typeof e === 'object' && e !== null && (e as { name?: unknown }).name === 'AbortError'
}
