import { ApiError } from '@renderer/api/errors'
import type { ItemOperation, PlaylistDto } from '@renderer/api/types'
import { uk } from '@renderer/ui/strings'
import { CommandHistory } from './CommandHistory'
import { PlaylistMemento } from './PlaylistMemento'
import { RestoreSnapshotCommand, type PlaylistChange, type PlaylistEditCommand } from './commands'

/** The playlist endpoints the editor uses (a fake server in tests). */
export interface PlaylistApi {
  get(id: string): Promise<PlaylistDto>
  applyOperations(id: string, version: number, operations: ItemOperation[]): Promise<PlaylistDto>
  update(id: string, body: { title?: string; description?: string | null; version: number }): Promise<PlaylistDto>
}

/**
 * Edits one playlist with undo/redo (табл. 1.7). Every edit goes to the server at once with the version the
 * editor last saw; only a confirmed edit enters the history.
 *
 * - `409 VERSION_CONFLICT` (changed on another device): reload, clear the history (its positions no longer
 *   match), tell the user.
 * - no network: tell the user, history unchanged (no offline queue for playlists).
 */
export class PlaylistEditor {
  private current: PlaylistDto | null = null
  private snapshot: PlaylistMemento | null = null
  private readonly history = new CommandHistory<PlaylistEditCommand>()
  private readonly listeners = new Set<() => void>()

  constructor(
    private readonly api: PlaylistApi,
    private readonly notify: (message: string) => void
  ) {
    this.history.onChange(() => this.emit())
  }

  get playlist(): PlaylistDto | null {
    return this.current
  }

  get initial(): PlaylistMemento | null {
    return this.snapshot
  }

  get canUndo(): boolean {
    return this.history.canUndo
  }

  get canRedo(): boolean {
    return this.history.canRedo
  }

  /** Whether the playlist differs from how it was opened ("Відновити початковий стан" is useful). */
  get isModified(): boolean {
    return this.current !== null && this.snapshot !== null && !this.snapshot.matches(this.current)
  }

  async open(id: string): Promise<void> {
    this.current = await this.api.get(id)
    this.snapshot = PlaylistMemento.of(this.current)
    this.history.clear()
    this.emit()
  }

  async run(command: PlaylistEditCommand): Promise<boolean> {
    if (!this.current) return false
    const ok = await this.send(command.execute(this.current))
    if (ok) {
      this.history.push(command)
    }
    return ok
  }

  async undo(): Promise<boolean> {
    const command = this.current ? this.history.popUndo() : null
    if (!command || !this.current) return false
    const ok = await this.send(command.undo(this.current))
    if (!ok && this.history.canRedo) {
      this.history.cancelUndo()
    }
    return ok
  }

  async redo(): Promise<boolean> {
    const command = this.current ? this.history.popRedo() : null
    if (!command || !this.current) return false
    const ok = await this.send(command.execute(this.current))
    if (!ok && this.history.canUndo) {
      this.history.cancelRedo()
    }
    return ok
  }

  async restoreInitial(): Promise<boolean> {
    return this.snapshot ? this.run(new RestoreSnapshotCommand(this.snapshot)) : false
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /** True when the server accepted the change; false when there was nothing to send or it failed. */
  private async send(change: PlaylistChange): Promise<boolean> {
    const playlist = this.current
    const hasItems = Boolean(change.operations?.length)
    if (!playlist || (!hasItems && !change.meta)) {
      return false
    }
    try {
      let next = playlist
      if (hasItems) {
        next = await this.api.applyOperations(playlist.id, next.version, change.operations ?? [])
      }
      if (change.meta) {
        next = await this.api.update(playlist.id, { ...change.meta, version: next.version })
      }
      this.current = next
      this.emit()
      return true
    } catch (e) {
      await this.handleError(e, playlist.id)
      return false
    }
  }

  private async handleError(e: unknown, id: string): Promise<void> {
    if (e instanceof ApiError && e.code === 'VERSION_CONFLICT') {
      try {
        this.current = await this.api.get(id)
      } catch {
        // keep the stale view; the next edit will report again
      }
      this.history.clear()
      this.notify(uk.playlistChangedElsewhere)
      this.emit()
    } else if (e instanceof ApiError && e.code === 'NETWORK') {
      this.notify(uk.offlineEditBlocked)
    } else {
      this.notify(e instanceof Error ? e.message : String(e))
    }
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb())
  }
}
