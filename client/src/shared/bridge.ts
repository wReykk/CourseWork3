/**
 * The contract of `window.resonance`: everything the renderer may ask the main process for. Main implements it
 * through IPC handlers, preload exposes it, renderer calls it.
 */
import type { EqPresetDto, PlayerStateDto } from './dto'
import type { LocalTrackEdit, PlayerCommandId, ScanResult } from './types'

export interface AppConfig {
  serverUrl: string
  theme: 'light' | 'dark'
  localFolders: string[]
  cachedPresets: EqPresetDto[]
  /** Local tracks renamed inside the app, by file path (the files keep their own tags). */
  localEdits: Record<string, LocalTrackEdit>
  /** Paths removed from "Локальні файли" (the files stay on disk; adding them again brings them back). */
  localRemoved: string[]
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

export interface LocalFilesBridge {
  /** File dialog (several files); the chosen files become playable. */
  pickFiles(): Promise<ScanResult>
  /** Folder dialog; the folder is remembered in config.localFolders and rescanned on the next start. */
  pickFolder(): Promise<ScanResult>
  /** Files or folders dropped onto the window. */
  scan(paths: string[]): Promise<ScanResult>
  /** Rescans config.localFolders. */
  rescanSaved(): Promise<ScanResult>
  /** Disk path of a dropped File (Electron hides it from the page). */
  pathForFile(file: File): string
}

export interface ResonanceBridge {
  session: SessionBridge
  config: ConfigBridge
  state: StateBridge
  local: LocalFilesBridge
  /** Save dialog, then writes `content` (UTF-8) to the chosen file; false when the user cancelled. */
  saveFile(options: { defaultName: string; content: string }): Promise<boolean>
  /** Keyboard media keys, delivered even when the window is in the background. Returns an unsubscribe. */
  onMediaKey(cb: (command: PlayerCommandId) => void): () => void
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
  localPickFiles: 'local:pick-files',
  localPickFolder: 'local:pick-folder',
  localScan: 'local:scan',
  localRescan: 'local:rescan',
  mediaKey: 'app:media-key',
  saveFile: 'app:save-file',
  beforeQuit: 'app:before-quit',
  beforeQuitDone: 'app:before-quit-done'
} as const
