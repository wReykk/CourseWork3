import { uk } from '@renderer/ui/strings'
import type { ConfigBridge, LocalFilesBridge } from '@shared/bridge'
import type { LocalTrack, LocalTrackEdit, ScanResult, SkippedFile } from '@shared/types'

/** Extensions of audio files: one of these that could not be played is worth telling the user about. */
const AUDIO_EXTENSIONS = new Set([
  'mp3',
  'flac',
  'wav',
  'ogg',
  'oga',
  'opus',
  'm4a',
  'aac',
  'mp4',
  'wma',
  'ape',
  'aiff',
  'aif',
  'wv',
  'mka',
  'webm',
  'dsf'
])

const NAMES_SHOWN = 3

/**
 * "Пропущено 2 файл(ів): a.wma, b.flac" — or null when nothing worth reporting was skipped. Damaged audio and
 * audio of an unsupported format are reported; pictures, text and other files next to the music are not.
 */
export function skippedSummary(skipped: SkippedFile[]): string | null {
  const names = skipped
    .filter((s) => s.reason === 'UNREADABLE' || AUDIO_EXTENSIONS.has(extension(s.path)))
    .map((s) => s.path.split(/[\\/]/).pop() ?? s.path)
  if (names.length === 0) return null
  const shown = names.slice(0, NAMES_SHOWN).join(', ')
  const rest = names.length - NAMES_SHOWN
  return uk.library.skipped(names.length, rest > 0 ? `${shown} ${uk.library.andMore(rest)}` : shown)
}

function extension(path: string): string {
  const dot = path.lastIndexOf('.')
  return dot < 0 ? '' : path.slice(dot + 1).toLowerCase()
}

export type LocalSort = 'title' | 'artist' | 'album' | 'duration'

/** Tracks whose title, artist or album contains the query (case does not matter); all for an empty query. */
export function findLocal(tracks: LocalTrack[], query: string): LocalTrack[] {
  const q = query.trim().toLocaleLowerCase('uk')
  if (!q) return tracks
  return tracks.filter((t) =>
    [t.title, t.artist, t.album ?? ''].some((field) => field.toLocaleLowerCase('uk').includes(q))
  )
}

/** A sorted copy; ties (same artist or album) are ordered by title, tracks without an album go last. */
export function sortLocal(tracks: LocalTrack[], by: LocalSort): LocalTrack[] {
  const byTitle = (a: LocalTrack, b: LocalTrack) => a.title.localeCompare(b.title, 'uk')
  const compare: Record<LocalSort, (a: LocalTrack, b: LocalTrack) => number> = {
    title: byTitle,
    artist: (a, b) => a.artist.localeCompare(b.artist, 'uk') || byTitle(a, b),
    album: (a, b) =>
      (a.album === null ? 1 : 0) - (b.album === null ? 1 : 0) ||
      (a.album ?? '').localeCompare(b.album ?? '', 'uk') ||
      byTitle(a, b),
    duration: (a, b) => a.durationSec - b.durationSec || byTitle(a, b)
  }
  return [...tracks].sort(compare[by])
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

  /** Rescans the saved folders; at start-up (`quiet`) skipped files are not reported again. */
  rescan(options: { quiet?: boolean } = {}): Promise<void> {
    return this.take(this.bridge.rescanSaved(), false, options.quiet ?? false)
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

  /**
   * Files of a playlist on this computer: path → track (with the user's edit). A file that is gone is absent.
   * Scanning also lets the player open the files; the tracks are not added to "Локальні файли".
   */
  async resolve(paths: string[]): Promise<Map<string, LocalTrack>> {
    if (paths.length === 0) return new Map()
    const [result, prefs] = await Promise.all([this.bridge.scan(paths), this.loadPrefs()])
    return new Map(result.tracks.map((t) => [t.path, withEdit(t, prefs.edits[t.path])]))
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
  private async take(scan: Promise<ScanResult>, chosen: boolean, quiet = false): Promise<void> {
    const [result, prefs] = await Promise.all([scan, this.loadPrefs()])
    for (const track of result.tracks) {
      this.byPath.set(track.path, track)
    }
    if (chosen && result.tracks.some((t) => prefs.removed.has(t.path))) {
      result.tracks.forEach((t) => prefs.removed.delete(t.path))
      await this.config.update({ localRemoved: [...prefs.removed] })
    }
    const summary = quiet ? null : skippedSummary(result.skipped)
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
