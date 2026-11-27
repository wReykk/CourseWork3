import { ApiError } from '@renderer/api/errors'
import type { Api } from '@renderer/api/endpoints'
import type { PlaylistDto, PlaylistSummaryDto } from '@renderer/api/types'
import { uk } from '@renderer/ui/strings'
import type { PlaylistEditor } from './PlaylistEditor'
import { AddTracksCommand } from './commands'

/**
 * The user's playlists as the sidebar shows them, plus actions that do not need the editor: create, delete,
 * import from M3U, add tracks from anywhere in the catalog.
 */
export class PlaylistLibrary {
  private list: PlaylistSummaryDto[] = []
  private readonly listeners = new Set<() => void>()

  constructor(
    private readonly api: Api['playlists'],
    private readonly editor: PlaylistEditor,
    private readonly notify: (message: string, kind?: 'info' | 'error') => void
  ) {}

  get summaries(): PlaylistSummaryDto[] {
    return this.list
  }

  async refresh(): Promise<void> {
    try {
      this.list = await this.api.list()
      this.emit()
    } catch (e) {
      this.report(e)
    }
  }

  async create(title: string, description: string): Promise<PlaylistDto | null> {
    try {
      const created = await this.api.create({ title: title.trim(), description: description.trim() || null })
      await this.refresh()
      return created
    } catch (e) {
      this.report(e)
      return null
    }
  }

  async remove(id: string, title: string): Promise<boolean> {
    try {
      await this.api.remove(id)
      this.notify(uk.playlists.removed(title))
      await this.refresh()
      return true
    } catch (e) {
      this.report(e)
      return false
    }
  }

  /** ФВ-22: the server matches each entry to a catalog track; what it could not match is listed to the user. */
  async importM3u(file: File): Promise<PlaylistDto | null> {
    try {
      const result = await this.api.importM3u(file)
      this.notify(uk.playlists.imported(result.playlist.title, result.playlist.items.length))
      if (result.skipped.length > 0) {
        this.notify(uk.playlists.importSkipped(result.skipped.join(', ')), 'error')
      }
      await this.refresh()
      return result.playlist
    } catch (e) {
      this.report(e)
      return null
    }
  }

  /**
   * "Додати до плейлиста": through the editor (undoable) when that playlist is open, otherwise straight to
   * the server with its current version.
   */
  async addTracks(playlistId: string, trackIds: string[]): Promise<void> {
    try {
      if (this.editor.playlist?.id === playlistId) {
        if (!(await this.editor.run(new AddTracksCommand(trackIds, null)))) return
      } else {
        const current = await this.api.get(playlistId)
        await this.api.applyOperations(
          playlistId,
          current.version,
          trackIds.map((trackId) => ({ type: 'ADD', trackId }))
        )
      }
      const title = this.list.find((p) => p.id === playlistId)?.title ?? ''
      this.notify(uk.playlists.added(title))
      await this.refresh()
    } catch (e) {
      this.report(e)
    }
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private report(e: unknown): void {
    if (e instanceof ApiError && e.code === 'NETWORK') {
      this.notify(uk.offlineEditBlocked, 'error')
    } else {
      this.notify(e instanceof Error ? e.message : String(e), 'error')
    }
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb())
  }
}
