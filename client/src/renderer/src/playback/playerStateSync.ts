import type { EqStateDto } from '@renderer/api/types'
import type { PlayerController } from './PlayerController'
import { toSnapshot, type PlayerSnapshot } from './PlayerMemento'

export interface PlayerStateSyncDeps {
  controller: Pick<PlayerController, 'createMemento' | 'onChange'>
  /** Current equalizer state (EqualizerModel, Task 9); null until it exists. */
  eq: () => EqStateDto | null
  /** state.json through the main process. */
  file: { load(): Promise<PlayerSnapshot | null>; save(s: PlayerSnapshot): Promise<void> }
  /** GET/PUT /api/me/player-state. */
  server: { get(): Promise<PlayerSnapshot | null>; save(s: PlayerSnapshot): Promise<unknown> }
  loggedIn: () => boolean
  timers?: { setTimeout(cb: () => void, ms: number): unknown; clearTimeout(h: unknown): void }
  now?: () => Date
}

const SAVE_EVERY_MS = 15_000

/**
 * Keeps the player state between launches and devices (ФВ-29, НФВ-04): a local copy in state.json always,
 * and the server copy when logged in. While something changes it saves at most once per 15 s; on quit it
 * saves at once. At start the newer of the two copies wins.
 */
export class PlayerStateSync {
  private timer: unknown = null
  private readonly timers: NonNullable<PlayerStateSyncDeps['timers']>
  private readonly now: () => Date

  constructor(private readonly deps: PlayerStateSyncDeps) {
    this.timers = deps.timers ?? {
      setTimeout: (cb, ms) => globalThis.setTimeout(cb, ms),
      clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof setTimeout>)
    }
    this.now = deps.now ?? (() => new Date())
  }

  start(): void {
    this.deps.controller.onChange(() => {
      if (this.timer === null) {
        this.timer = this.timers.setTimeout(() => {
          this.timer = null
          void this.save()
        }, SAVE_EVERY_MS)
      }
    })
  }

  /** Saves right now (window closing); a pending throttled save is dropped. */
  async flush(): Promise<void> {
    if (this.timer !== null) {
      this.timers.clearTimeout(this.timer)
      this.timer = null
    }
    await this.save()
  }

  /** The newer of the server and file copies; the file when offline or logged out; null when there is none. */
  async loadInitial(): Promise<PlayerSnapshot | null> {
    const [server, file] = await Promise.all([
      this.deps.loggedIn() ? this.deps.server.get().catch(() => null) : Promise.resolve(null),
      this.deps.file.load().catch(() => null)
    ])
    if (!server) return file
    if (!file) return server
    return Date.parse(server.updatedAt) >= Date.parse(file.updatedAt) ? server : file
  }

  private async save(): Promise<void> {
    const snapshot = toSnapshot(this.deps.controller.createMemento(), this.deps.eq(), this.now().toISOString())
    await this.deps.file.save(snapshot).catch(() => undefined)
    if (this.deps.loggedIn()) {
      await this.deps.server.save(snapshot).catch(() => undefined)
    }
  }
}
