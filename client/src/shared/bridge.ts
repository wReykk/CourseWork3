/**
 * The contract of `window.resonance`: everything the renderer may ask the main process for. Main implements it
 * through IPC handlers, preload exposes it, renderer calls it.
 */
import type { EqPresetDto, PlayerStateDto } from './dto'
import type { LocalTrackEdit, PlayerCommandId, ScanResult } from './types'

/** One account's "Локальні файли" on this computer. */
export interface LocalLibraryPrefs {
  /** Folders and files the user added; rescanned when the library opens. */
  paths: string[]
  /** Local tracks renamed inside the app, by file path (the files keep their own tags). */
  edits: Record<string, LocalTrackEdit>
  /** Paths removed from the list (the files stay on disk; adding them again brings them back). */
  removed: string[]
}

/** The library of a version that kept one library for everybody; the next account to sign in takes it. */
export const LEGACY_LIBRARY = '__legacy__'

export interface AppConfig {
  serverUrl: string
  theme: 'light' | 'dark'
  cachedPresets: EqPresetDto[]
  /** Local libraries by account id: each account sees only its own local files. */
  libraries: Record<string, LocalLibraryPrefs>
  /** The account that signed in last: offline mode opens its library. */
  lastLibraryOwner: string | null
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
  /** Folder dialog: the folder's tracks and the folder itself (null when cancelled), for the library to keep. */
  pickFolder(): Promise<ScanResult & { folder: string | null }>
  /** Files or folders (dropped onto the window, saved in the library, of a playlist). */
  scan(paths: string[]): Promise<ScanResult>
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
  mediaKey: 'app:media-key',
  saveFile: 'app:save-file',
  beforeQuit: 'app:before-quit',
  beforeQuitDone: 'app:before-quit-done'
} as const
