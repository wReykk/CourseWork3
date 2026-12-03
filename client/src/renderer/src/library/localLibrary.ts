import { uk } from '@renderer/ui/strings'
import type { ConfigBridge, LocalFilesBridge } from '@shared/bridge'
import type { LocalTrack, LocalTrackEdit, ScanResult, SkippedFile } from '@shared/types'

/** "Пропущено 2 файл(ів): a.wma, b.flac" — or null when nothing was skipped (табл. 1.9, 3а). */
export function skippedSummary(skipped: SkippedFile[]): string | null {
  if (skipped.length === 0) return null
  const names = skipped.map((s) => s.path.split(/[\\/]/).pop() ?? s.path)
  return uk.library.skipped(skipped.length, names.join(', '))
}

interface Prefs {
  edits: Record<string, LocalTrackEdit>
  removed: Set<string>
}

/**
 * The "Локальні файли" section: tracks from this computer (ФВ-10). Files come from the dialogs, from drag and
 * drop, and from saved folders rescanned at start. Each scan reports what it skipped.
 *
 * The user may rename a track (title, artist, album) or remove it from the section. Both live only in the app's
 * config: the file keeps its own tags and stays on disk.
 */
export class LocalLibrary {
  /** Tracks as the files describe them (before the user's edits). */
  private byPath = new Map<string, LocalTrack>()
  private snapshot: LocalTrack[] = []
  private readonly listeners = new Set<() => void>()
  private prefs: Promise<Prefs> | null = null
  private edited = new Set<string>()
  private shown = new Map<string, LocalTrack>()

  constructor(
    private readonly bridge: LocalFilesBridge,
    private readonly notify: (message: string, kind?: 'info' | 'error') => void,
    private readonly config: Pick<ConfigBridge, 'get' | 'update'>
  ) {}

  /** Sorted by title; the same array until the next change (safe for React's useSyncExternalStore). */
  get tracks(): LocalTrack[] {
    return this.snapshot
  }

  get tracksSnapshot(): LocalTrack[] {
    return this.snapshot
  }

  addFiles(): Promise<void> {
    return this.take(this.bridge.pickFiles(), true)
  }

  addFolder(): Promise<void> {
    return this.take(this.bridge.pickFolder(), true)
  }

  async dropPaths(paths: string[]): Promise<void> {
    const real = paths.filter((p) => p.length > 0)
    if (real.length > 0) {
      await this.take(this.bridge.scan(real), true)
    }
  }

  /** Saved folders, at start; quiet unless something was skipped. */
  rescan(): Promise<void> {
    return this.take(this.bridge.rescanSaved(), false)
  }

  /** Renames a track inside the app. The title must not be empty; an empty album means "no album". */
  async edit(path: string, edit: LocalTrackEdit): Promise<void> {
    const title = edit.title.trim()
    if (title.length === 0) throw new Error('title is empty')
    const album = edit.album?.trim() || null
    const prefs = await this.loadPrefs()
    prefs.edits = { ...prefs.edits, [path]: { title, artist: edit.artist.trim(), album } }
    await this.config.update({ localEdits: prefs.edits })
    this.changed(prefs)
  }

  /** Drops the edit: the track shows the tags of its file again. */
  async resetEdit(path: string): Promise<void> {
    const prefs = await this.loadPrefs()
    const { [path]: _dropped, ...rest } = prefs.edits
    prefs.edits = rest
    await this.config.update({ localEdits: prefs.edits })
    this.changed(prefs)
  }

  /** Hides a track from the section; the file stays on disk. Adding the file again brings it back. */
  async remove(path: string): Promise<void> {
    const prefs = await this.loadPrefs()
    prefs.removed.add(path)
    await this.config.update({ localRemoved: [...prefs.removed] })
    this.changed(prefs)
  }

  /** Whether the track shows the user's edit rather than its file's tags (synchronous: for the UI). */
  isEdited(path: string): boolean {
    return this.edited.has(path)
  }

  /** The track as the list shows it (with the user's edit); undefined when it is not in the list. */
  find(path: string): LocalTrack | undefined {
    return this.shown.get(path)
  }

  /** The track as its file describes it, for "Відновити з файлу". */
  original(path: string): LocalTrack | undefined {
    return this.byPath.get(path)
  }

  /** The user's edit put on a track found elsewhere (a queue restored from the saved player state). */
  async apply(track: LocalTrack): Promise<LocalTrack> {
    return withEdit(track, (await this.loadPrefs()).edits[track.path])
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /** `chosen`: the user picked these files now, so the ones removed earlier come back. */
  private async take(scan: Promise<ScanResult>, chosen: boolean): Promise<void> {
    const [result, prefs] = await Promise.all([scan, this.loadPrefs()])
    for (const track of result.tracks) {
      this.byPath.set(track.path, track)
    }
    if (chosen && result.tracks.some((t) => prefs.removed.has(t.path))) {
      result.tracks.forEach((t) => prefs.removed.delete(t.path))
      await this.config.update({ localRemoved: [...prefs.removed] })
    }
    const summary = skippedSummary(result.skipped)
    if (summary) {
      this.notify(summary, 'error')
    }
    this.changed(prefs)
  }

  private changed(prefs: Prefs): void {
    this.edited = new Set(Object.keys(prefs.edits))
    this.snapshot = [...this.byPath.values()]
      .filter((t) => !prefs.removed.has(t.path))
      .map((t) => withEdit(t, prefs.edits[t.path]))
      .sort((a, b) => a.title.localeCompare(b.title, 'uk'))
    this.shown = new Map(this.snapshot.map((t) => [t.path, t]))
    this.listeners.forEach((cb) => cb())
  }

  private loadPrefs(): Promise<Prefs> {
    this.prefs ??= this.config.get().then((c) => ({ edits: { ...c.localEdits }, removed: new Set(c.localRemoved) }))
    return this.prefs
  }
}

function withEdit(track: LocalTrack, edit: LocalTrackEdit | undefined): LocalTrack {
  return edit ? { ...track, ...edit } : track
}
