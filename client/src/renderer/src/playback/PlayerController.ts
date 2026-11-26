import type { RepeatMode } from '@renderer/api/types'
import type { AudioFacade } from '@renderer/audio/AudioFacade'
import type { PlayableItem } from '@renderer/audio/types'
import { uk } from '@renderer/ui/strings'
import type { PlaybackQueue, QueueEntry } from './PlaybackQueue'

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

  constructor(private readonly deps: PlayerControllerDeps) {
    this.snapshot = this.read()
    const { facade, queue } = deps
    facade.on('timeupdate', () => this.emit())
    facade.on('playing', () => this.emit())
    facade.on('ended', () => void this.onEnded())
    facade.on('error', (e) => {
      if (e.kind === 'unsupported') {
        deps.notify(uk.unsupportedFormat)
        void this.next()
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

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /** Loads and plays the queue's current entry; one that cannot be loaded is reported and skipped. */
  protected async startCurrent(): Promise<void> {
    const { facade, queue } = this.deps
    for (let attempts = 0; attempts <= queue.list.length + queue.upNext.length; attempts++) {
      const entry = queue.current
      if (!entry) {
        facade.stop()
        this.emit()
        return
      }
      try {
        await facade.load(entry.item)
        await facade.play()
        this.emit()
        return
      } catch {
        this.deps.notify(uk.unsupportedFormat)
        queue.advance('skip')
      }
    }
    facade.stop()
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
