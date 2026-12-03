import type { AudioEvents } from '@renderer/audio/AudioFacade'
import type { PlayableItem } from '@renderer/audio/types'
import type { TrackDto } from '@renderer/api/types'
import type { PlayerAudio } from './PlayerController'

/** A facade stand-in: plays nothing, lets tests move time and fire events. */
export class FakeFacade implements PlayerAudio {
  position = 0
  duration = 0
  playing = false
  volume = 1
  current: PlayableItem | null = null
  loads: { item: PlayableItem; at: number }[] = []
  seeks: number[] = []
  stops = 0
  failLoad: Error | null = null
  /** Items the browser cannot open: play() rejects and the media element reports an error, as Chromium does. */
  readonly unplayable = new Set<PlayableItem>()
  /**
   * Like a browser on a slow network: play() waits for data until `finishPlay()`; a load() or pause() meanwhile
   * rejects the waiting play() with an AbortError ("interrupted by a new load request" / "by a call to pause()").
   */
  slowPlay = false
  private pendingPlay: { resolve(): void; reject(e: Error): void } | null = null
  private readonly listeners = new Map<string, Set<(e: never) => void>>()

  async load(item: PlayableItem, startAtSec = 0): Promise<void> {
    this.abortPendingPlay('The play() request was interrupted by a new load request.')
    if (this.failLoad) throw this.failLoad
    this.current = item
    this.position = startAtSec
    this.duration = item.track.durationSec
    this.loads.push({ item, at: startAtSec })
  }
  async play(): Promise<void> {
    if (this.current && this.unplayable.has(this.current)) {
      this.fire('error', { kind: 'unsupported' })
      throw new DOMException('The element has no supported sources.', 'NotSupportedError')
    }
    this.playing = true
    if (this.slowPlay) {
      await new Promise<void>((resolve, reject) => (this.pendingPlay = { resolve, reject }))
    }
  }
  finishPlay(): void {
    this.pendingPlay?.resolve()
    this.pendingPlay = null
  }
  pause(): void {
    this.abortPendingPlay('The play() request was interrupted by a call to pause().')
    this.playing = false
  }
  private abortPendingPlay(message: string): void {
    this.pendingPlay?.reject(new DOMException(message, 'AbortError'))
    this.pendingPlay = null
  }
  stop(): void {
    this.stops++
    this.playing = false
    this.current = null
    this.position = 0
  }
  seek(sec: number): void {
    this.seeks.push(sec)
    this.position = sec
  }
  setVolume(v: number): void {
    this.volume = Math.min(1, Math.max(0, v))
  }
  on<K extends keyof AudioEvents>(event: K, cb: (e: AudioEvents[K]) => void): () => void {
    const set = this.listeners.get(event) ?? new Set()
    set.add(cb as (e: never) => void)
    this.listeners.set(event, set)
    return () => set.delete(cb as (e: never) => void)
  }
  fire<K extends keyof AudioEvents>(event: K, payload: AudioEvents[K]): void {
    this.listeners.get(event)?.forEach((cb) => (cb as (e: AudioEvents[K]) => void)(payload))
  }
}

export function catalogItem(id: string, durationSec = 200): PlayableItem {
  const track: TrackDto = {
    id,
    title: `Трек ${id}`,
    artists: [{ id: 'ar', name: 'Виконавець' }],
    album: null,
    trackNumber: null,
    durationSec,
    genres: [],
    files: [{ id: `f-${id}`, format: 'MP3', codec: null, bitrateKbps: null, sampleRateHz: null, sizeBytes: 1 }],
    liked: false
  }
  return { kind: 'CATALOG', track }
}

export function localItem(name: string, durationSec = 200): PlayableItem {
  return {
    kind: 'LOCAL',
    track: {
      path: `C:\\Музика\\${name}.mp3`,
      title: name,
      artist: 'Хтось',
      album: null,
      durationSec,
      format: 'MP3',
      codec: null,
      bitrateKbps: null,
      sampleRateHz: null
    }
  }
}

/** Lets pending promise callbacks run. */
export async function flush(): Promise<void> {
  for (let i = 0; i < 5; i++) await Promise.resolve()
}
