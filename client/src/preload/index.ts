import { contextBridge, ipcRenderer } from 'electron'
import { IPC, type ResonanceBridge } from '@shared/bridge'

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
  onBeforeQuit: (cb) => {
    ipcRenderer.on(IPC.beforeQuit, () => {
      void cb()
        .catch(() => undefined)
        .finally(() => ipcRenderer.send(IPC.beforeQuitDone))
    })
  }
}

contextBridge.exposeInMainWorld('resonance', bridge)
