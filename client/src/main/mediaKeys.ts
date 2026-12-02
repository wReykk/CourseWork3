import { BrowserWindow, app, globalShortcut } from 'electron'
import { IPC } from '@shared/bridge'
import { MEDIA_KEY_COMMANDS } from '@shared/types'

/**
 * Keyboard media keys work even when the window is not focused (ФВ-16): each one is a global shortcut that
 * forwards its player command to the page, which runs the same PlayerCommand as the on-screen button.
 */
export function registerMediaKeys(window: BrowserWindow): void {
  for (const [accelerator, command] of Object.entries(MEDIA_KEY_COMMANDS)) {
    // Another app (or the OS) may own the key already; then the in-window hotkeys still work.
    globalShortcut.register(accelerator, () => window.webContents.send(IPC.mediaKey, command))
  }
  app.on('will-quit', () => globalShortcut.unregisterAll())
}
