import { contextBridge, ipcRenderer, webUtils } from 'electron'
import { IPC, type ResonanceBridge } from '@shared/bridge'
import type { PlayerCommandId } from '@shared/types'

/** The only door from the page to the system: exactly the calls listed in ResonanceBridge, nothing else. */
const bridge: ResonanceBridge = {
  session: {
    load: () => ipcRenderer.invoke(IPC.sessionLoad),
    save: (token) => ipcRenderer.invoke(IPC.sessionSave, token),
    clear: () => ipcRenderer.invoke(IPC.sessionClear)
  },
  config: {
    get: () => ipcRenderer.invoke(IPC.configGet),
    update: (patch) => ipcRenderer.invoke(IPC.configUpdate, patch)
  },
  state: {
    load: () => ipcRenderer.invoke(IPC.stateLoad),
    save: (snapshot) => ipcRenderer.invoke(IPC.stateSave, snapshot)
  },
  local: {
    pickFiles: () => ipcRenderer.invoke(IPC.localPickFiles),
    pickFolder: () => ipcRenderer.invoke(IPC.localPickFolder),
    scan: (paths) => ipcRenderer.invoke(IPC.localScan, paths),
    rescanSaved: () => ipcRenderer.invoke(IPC.localRescan),
    pathForFile: (file) => webUtils.getPathForFile(file)
  },
  saveFile: (options) => ipcRenderer.invoke(IPC.saveFile, options),
  onMediaKey: (cb) => {
    const listener = (_e: Electron.IpcRendererEvent, command: PlayerCommandId) => cb(command)
    ipcRenderer.on(IPC.mediaKey, listener)
    return () => ipcRenderer.removeListener(IPC.mediaKey, listener)
  },
  onBeforeQuit: (cb) => {
    ipcRenderer.on(IPC.beforeQuit, () => {
      void cb()
        .catch(() => undefined)
        .finally(() => ipcRenderer.send(IPC.beforeQuitDone))
    })
  }
}

contextBridge.exposeInMainWorld('resonance', bridge)
