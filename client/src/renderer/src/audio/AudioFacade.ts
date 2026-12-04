import { EqualizerChain } from './EqualizerChain'
import type { EqSettings, PlayableItem } from './types'

export type AudioErrorKind = 'network' | 'unsupported'

export interface AudioEvents {
  ended: void
  timeupdate: void
  /** `startupMs`: from play() to sound (НФВ-01); null when playback resumed on its own (after buffering). */
  playing: { startupMs: number | null }
  error: { kind: AudioErrorKind }
}

export interface Timers {
  setTimeout(cb: () => void, ms: number): unknown
  clearTimeout(handle: unknown): void
}

export interface AudioFacadeDeps {
  audio: HTMLAudioElement
  createContext: () => AudioContext
  resolveSource: (item: PlayableItem) => Promise<string>
  timers?: Timers
  now?: () => number
}

const MEDIA_ERR_ABORTED = 1
const MEDIA_ERR_NETWORK = 2
const RETRY_DELAYS_MS = [1000, 2000, 4000]
const STALL_LIMIT_MS = 10_000

/**
 * Facade over `<audio>` + Web Audio: the rest of the app says load/play/pause/seek/setVolume/setEqualizer and
 * never touches media elements, audio nodes, stream URLs or retries.
 *
 * Graph: <audio> → MediaElementSource → EqualizerChain → volume gain → speakers. The AudioContext is created on
 * the first play() (browsers allow audio to start only after a user gesture).
 *
 * A catalog track that loses the network is reloaded from the same position after 1, 2 and 4 s, each time with
 * a fresh URL (and token); after that the player pauses and reports `network`. A file the browser cannot
 * decode is reported as `unsupported` at once.
 */
export class AudioFacade {
  private readonly audio: HTMLAudioElement
  private readonly timers: Timers
  private readonly now: () => number
  private readonly listeners: { [K in keyof AudioEvents]: Set<(e: AudioEvents[K]) => void> } = {
    ended: new Set(),
    timeupdate: new Set(),
    playing: new Set(),
    error: new Set()
  }

  private ctx: AudioContext | null = null
  private chain: EqualizerChain | null = null
  private volumeNode: GainNode | null = null
  private volumeValue = 1
  private eq: EqSettings = { enabled: true, preampDb: 0, bandGains: Array(10).fill(0) }

  private item: PlayableItem | null = null
  private loadId = 0
  private retries = 0
  private retryTimer: unknown = null
  private stallTimer: unknown = null
  private playRequestedAt: number | null = null

  constructor(private readonly deps: AudioFacadeDeps) {
    this.audio = deps.audio
    this.audio.crossOrigin = 'anonymous'
    this.timers = deps.timers ?? {
      setTimeout: (cb, ms) => globalThis.setTimeout(cb, ms),
      clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>)
    }
    this.now = deps.now ?? (() => performance.now())

    this.audio.addEventListener('ended', () => this.emit('ended', undefined))
    this.audio.addEventListener('timeupdate', () => {
      this.clearStall()
      this.emit('timeupdate', undefined)
    })
    this.audio.addEventListener('progress', () => this.clearStall())
    this.audio.addEventListener('playing', () => {
      this.clearStall()
      this.retries = 0
      const startupMs = this.playRequestedAt === null ? null : Math.round(this.now() - this.playRequestedAt)
      this.playRequestedAt = null
      this.emit('playing', { startupMs })
    })
    this.audio.addEventListener('stalled', () => {
      this.clearStall()
      this.stallTimer = this.timers.setTimeout(() => this.onNetworkError(), STALL_LIMIT_MS)
    })
    this.audio.addEventListener('error', () => this.onMediaError())
  }

  get position(): number {
    return this.audio.currentTime || 0
  }

  get duration(): number {
    return Number.isFinite(this.audio.duration) ? this.audio.duration : 0
  }

  get playing(): boolean {
    return !this.audio.paused
  }

  get volume(): number {
    return this.volumeValue
  }

  get current(): PlayableItem | null {
    return this.item
  }

  /** Loads a new item (paused) at `startAtSec`; throws if its URL cannot be built (e.g. no audio file). */
  async load(item: PlayableItem, startAtSec = 0): Promise<void> {
    this.cancelRetry()
    this.retries = 0
    this.item = item
    await this.setSource(startAtSec)
  }

  async play(): Promise<void> {
    this.ensureGraph()
    await this.ctx?.resume()
    this.playRequestedAt = this.now()
    await this.audio.play()
  }

  pause(): void {
    this.playRequestedAt = null
    this.audio.pause()
  }

  /** Stops and unloads: nothing keeps streaming in the background. */
  stop(): void {
    this.cancelRetry()
    this.clearStall()
    this.loadId++
    this.pause()
    this.item = null
    this.audio.removeAttribute('src')
    this.audio.load()
  }

  seek(sec: number): void {
    const max = this.duration || Number.POSITIVE_INFINITY
    this.audio.currentTime = Math.min(Math.max(sec, 0), max)
  }

  setVolume(v: number): void {
    this.volumeValue = Math.min(1, Math.max(0, Number.isFinite(v) ? v : 0))
    this.volumeNode?.gain.setTargetAtTime(this.volumeValue, this.ctx?.currentTime ?? 0, 0.01)
  }

  setEqualizer(settings: EqSettings): void {
    this.eq = { ...settings, bandGains: [...settings.bandGains] }
    this.chain?.apply(this.eq)
  }

  on<K extends keyof AudioEvents>(event: K, cb: (e: AudioEvents[K]) => void): () => void {
    this.listeners[event].add(cb)
    return () => this.listeners[event].delete(cb)
  }

  private emit<K extends keyof AudioEvents>(event: K, payload: AudioEvents[K]): void {
    this.listeners[event].forEach((cb) => cb(payload))
  }

  private ensureGraph(): void {
    if (this.ctx) {
      return
    }
    const ctx = this.deps.createContext()
    const source = ctx.createMediaElementSource(this.audio)
    const chain = new EqualizerChain(ctx)
    const volume = ctx.createGain()
    source.connect(chain.input)
    chain.output.connect(volume)
    volume.connect(ctx.destination)
    this.ctx = ctx
    this.chain = chain
    this.volumeNode = volume
    chain.apply(this.eq)
    this.setVolume(this.volumeValue)
  }

  private async setSource(startAtSec: number): Promise<void> {
    const item = this.item
    if (!item) {
      return
    }
    const id = ++this.loadId
    const url = await this.deps.resolveSource(item)
    if (id !== this.loadId) {
      return
    }
    this.audio.src = url
    this.audio.currentTime = startAtSec
  }

  private onMediaError(): void {
    const code = this.audio.error?.code
    if (code === MEDIA_ERR_ABORTED || !this.item) {
      return
    }
    if (code === MEDIA_ERR_NETWORK && this.item.kind === 'CATALOG') {
      this.onNetworkError()
      return
    }
    this.emit('error', { kind: 'unsupported' })
  }

  private onNetworkError(): void {
    this.clearStall()
    if (this.retryTimer !== null || !this.item) {
      return
    }
    const delay = RETRY_DELAYS_MS[this.retries]
    if (delay === undefined) {
      this.pause()
      this.emit('error', { kind: 'network' })
      return
    }
    this.retries++
    const position = this.position
    const resume = this.playRequestedAt !== null || !this.audio.paused
    this.retryTimer = this.timers.setTimeout(() => {
      this.retryTimer = null
      void this.setSource(position)
        .then(() => (resume ? this.audio.play() : undefined))
        .catch(() => this.onNetworkError())
    }, delay)
  }

  private cancelRetry(): void {
    if (this.retryTimer !== null) {
      this.timers.clearTimeout(this.retryTimer)
      this.retryTimer = null
    }
  }

  private clearStall(): void {
    if (this.stallTimer !== null) {
      this.timers.clearTimeout(this.stallTimer)
      this.stallTimer = null
    }
  }
}
