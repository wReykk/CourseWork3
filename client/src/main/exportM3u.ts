import { writeFile } from 'node:fs/promises'
import { BrowserWindow, dialog, ipcMain } from 'electron'
import { IPC } from '@shared/bridge'

const FORBIDDEN = '<>:"/\\|?*'

/** Characters Windows does not allow in file names. */
export function safeFileName(name: string): string {
  const cleaned = [...name].map((ch) => (ch.charCodeAt(0) < 32 || FORBIDDEN.includes(ch) ? '_' : ch)).join('').trim()
  return cleaned.length > 0 ? cleaned : 'playlist.m3u'
}

/** "Експорт M3U": the page has the text from the server, main asks where to save it (ФВ-22). */
export function registerSaveFile(): void {
  ipcMain.handle(IPC.saveFile, async (e, options: { defaultName?: unknown; content?: unknown }) => {
    const window = BrowserWindow.fromWebContents(e.sender)
    const dialogOptions: Electron.SaveDialogOptions = {
      title: 'Зберегти плейлист',
      defaultPath: safeFileName(String(options?.defaultName ?? 'playlist.m3u')),
      filters: [{ name: 'Плейлист M3U', extensions: ['m3u', 'm3u8'] }]
    }
    const result = window ? await dialog.showSaveDialog(window, dialogOptions) : await dialog.showSaveDialog(dialogOptions)
    if (result.canceled || !result.filePath) {
      return false
    }
    await writeFile(result.filePath, String(options?.content ?? ''), 'utf8')
    return true
  })
}
