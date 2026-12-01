/**
 * The contract of `window.resonance`: everything the renderer may ask the main process for. Main implements it
 * through IPC handlers, preload exposes it, renderer calls it.
 */
import type { EqPresetDto, PlayerStateDto } from './dto'

export interface AppConfig {
  serverUrl: string
  theme: 'light' | 'dark'
  localFolders: string[]
  cachedPresets: EqPresetDto[]
}

/** The player state as the server stores it; local items carry `localPath`. */
export type PlayerSnapshot = PlayerStateDto

export interface SessionBridge {
  load(): Promise<string | null>
  save(token: string): Promise<void>
  clear(): Promise<void>
}

export interface ConfigBridge {
  get(): Promise<AppConfig>
  update(patch: Partial<AppConfig>): Promise<AppConfig>
}

export interface StateBridge {
  load(): Promise<PlayerSnapshot | null>
  save(snapshot: PlayerSnapshot): Promise<void>
}

export interface ResonanceBridge {
  session: SessionBridge
  config: ConfigBridge
  state: StateBridge
  /** `cb` runs before the window closes; the main process waits for it at most 2 seconds. */
  onBeforeQuit(cb: () => Promise<void>): void
}

/** IPC channel names, shared so main and preload cannot drift apart. */
export const IPC = {
  sessionLoad: 'session:load',
  sessionSave: 'session:save',
  sessionClear: 'session:clear',
  configGet: 'config:get',
  configUpdate: 'config:update',
  stateLoad: 'state:load',
  stateSave: 'state:save',
  beforeQuit: 'app:before-quit',
  beforeQuitDone: 'app:before-quit-done'
} as const
