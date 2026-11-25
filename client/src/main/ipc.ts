import { BrowserWindow, ipcMain, safeStorage } from 'electron'
import { IPC, type AppConfig, type PlayerSnapshot } from '@shared/bridge'
import { readConfig, updateConfig } from './storage/config'
import { createSessionStore } from './storage/sessionStore'
import { readState, writeState } from './storage/stateFile'

/** Answers `window.resonance.*` calls; `dir` is the user-data folder. */
export function registerIpc(dir: string): void {
  const session = createSessionStore(dir, safeStorage)

  ipcMain.handle(IPC.sessionLoad, () => session.load())
  ipcMain.handle(IPC.sessionSave, (_e, token: string) => session.save(String(token)))
  ipcMain.handle(IPC.sessionClear, () => session.clear())
  ipcMain.handle(IPC.configGet, () => readConfig(dir))
  ipcMain.handle(IPC.configUpdate, (_e, patch: Partial<AppConfig>) => updateConfig(dir, patch ?? {}))
  ipcMain.handle(IPC.stateLoad, () => readState(dir))
  ipcMain.handle(IPC.stateSave, (_e, snapshot: PlayerSnapshot) => writeState(dir, snapshot))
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
