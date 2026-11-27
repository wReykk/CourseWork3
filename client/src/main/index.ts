import { join } from 'node:path'
import { app, BrowserWindow, protocol } from 'electron'
import { LOCAL_SCHEME } from '@shared/localUrl'
import { holdCloseForRenderer, registerIpc } from './ipc'
import { AllowList } from './local/allowList'
import { handleLocalRequest } from './local/protocol'
import { registerMediaKeys } from './mediaKeys'
import { registerSaveFile } from './exportM3u'

// Must happen before `ready`: lets <audio> stream (and seek in) resonance-local:// files.
protocol.registerSchemesAsPrivileged([
  { scheme: LOCAL_SCHEME, privileges: { stream: true, supportFetchAPI: true, corsEnabled: true } }
])

const allow = new AllowList()

function createWindow(): void {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    backgroundColor: '#ffffff',
    title: 'Resonance',
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  })

  holdCloseForRenderer(window)
  registerMediaKeys(window)

  const devUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devUrl) {
    void window.loadURL(devUrl)
  } else {
    void window.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
}

void app.whenReady().then(() => {
  protocol.handle(LOCAL_SCHEME, (request) => handleLocalRequest(request, allow))
  registerIpc(app.getPath('userData'), allow)
  registerSaveFile()
  createWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})
