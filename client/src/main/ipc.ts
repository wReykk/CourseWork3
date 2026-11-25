import { BrowserWindow, dialog, ipcMain, safeStorage } from 'electron'
import { IPC, type AppConfig, type PlayerSnapshot } from '@shared/bridge'
import type { ScanResult } from '@shared/types'
import type { AllowList } from './local/allowList'
import { scanPaths } from './local/scanner'
import { readConfig, updateConfig } from './storage/config'
import { createSessionStore } from './storage/sessionStore'
import { readState, writeState } from './storage/stateFile'

const AUDIO_EXTENSIONS = ['mp3', 'flac', 'wav', 'ogg', 'oga', 'opus', 'm4a', 'mp4', 'aac']

/** Answers `window.resonance.*` calls; `dir` is the user-data folder. */
export function registerIpc(dir: string, allow: AllowList): void {
  const session = createSessionStore(dir, safeStorage)

  /** Every scanned track becomes playable through resonance-local://. */
  const scan = async (paths: string[]): Promise<ScanResult> => {
    const result = await scanPaths(paths)
    allow.add(result.tracks.map((t) => t.path))
    return result
  }

  ipcMain.handle(IPC.sessionLoad, () => session.load())
  ipcMain.handle(IPC.sessionSave, (_e, token: string) => session.save(String(token)))
  ipcMain.handle(IPC.sessionClear, () => session.clear())
  ipcMain.handle(IPC.configGet, () => readConfig(dir))
  ipcMain.handle(IPC.configUpdate, (_e, patch: Partial<AppConfig>) => updateConfig(dir, patch ?? {}))

  ipcMain.handle(IPC.stateLoad, async () => {
    const state = await readState(dir)
    // Local files of the last session were added by the user before; let them play again after a restart.
    const local = [state?.currentItem, ...(state?.queue ?? [])]
      .map((item) => (item?.kind === 'LOCAL' ? item.localPath : null))
      .filter((p): p is string => typeof p === 'string' && p.length > 0)
    allow.add(local)
    return state
  })
  ipcMain.handle(IPC.stateSave, (_e, snapshot: PlayerSnapshot) => writeState(dir, snapshot))

  ipcMain.handle(IPC.localPickFiles, async (e) => {
    const window = BrowserWindow.fromWebContents(e.sender)
    const options: Electron.OpenDialogOptions = {
      title: 'Додати аудіофайли',
      properties: ['openFile', 'multiSelections'],
      filters: [
        { name: 'Аудіо', extensions: AUDIO_EXTENSIONS },
        { name: 'Усі файли', extensions: ['*'] }
      ]
    }
    const picked = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
    return picked.canceled ? { tracks: [], skipped: [] } : scan(picked.filePaths)
  })

  ipcMain.handle(IPC.localPickFolder, async (e) => {
    const window = BrowserWindow.fromWebContents(e.sender)
    const options: Electron.OpenDialogOptions = { title: 'Додати папку з музикою', properties: ['openDirectory'] }
    const picked = window ? await dialog.showOpenDialog(window, options) : await dialog.showOpenDialog(options)
    const folder = picked.filePaths[0]
    if (picked.canceled || !folder) {
      return { tracks: [], skipped: [] }
    }
    const config = await readConfig(dir)
    if (!config.localFolders.includes(folder)) {
      await updateConfig(dir, { localFolders: [...config.localFolders, folder] })
    }
    return scan([folder])
  })

  ipcMain.handle(IPC.localScan, (_e, paths: unknown) =>
    scan(Array.isArray(paths) ? paths.filter((p): p is string => typeof p === 'string') : [])
  )
  ipcMain.handle(IPC.localRescan, async () => scan((await readConfig(dir)).localFolders))
}

const QUIT_WAIT_MS = 2000

/**
 * Before the window closes, the renderer gets a chance to save the player state (ФВ-29): the close is held
 * until it answers or two seconds pass, whichever comes first.
 */
export function holdCloseForRenderer(window: BrowserWindow): void {
  let released = false
  window.on('close', (event) => {
    if (released) {
      return
    }
    event.preventDefault()
    const finish = () => {
      if (released) {
        return
      }
      released = true
      ipcMain.removeListener(IPC.beforeQuitDone, onDone)
      clearTimeout(timer)
      window.close()
    }
    const onDone = (e: Electron.IpcMainEvent) => {
      if (e.sender === window.webContents) {
        finish()
      }
    }
    const timer = setTimeout(finish, QUIT_WAIT_MS)
    ipcMain.on(IPC.beforeQuitDone, onDone)
    window.webContents.send(IPC.beforeQuit)
  })
}
