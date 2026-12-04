import { uk } from '@renderer/ui/strings'
import { LEGACY_LIBRARY, type ConfigBridge, type LocalFilesBridge, type LocalLibraryPrefs } from '@shared/bridge'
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
  paths: string[]
  edits: Record<string, LocalTrackEdit>
  removed: Set<string>
}

const emptyPrefs = (): Prefs => ({ paths: [], edits: {}, removed: new Set() })

/**
 * The "Локальні файли" section: tracks from this computer (ФВ-10). Each account has its own library on this
 * computer: the folders and files it added (rescanned when the library opens), its renamed tracks and the tracks
 * it removed from the list. All of it lives only in the app's config: files keep their tags and stay on disk.
 * Signed out the list is empty; offline it is the library of the account that signed in last.
 */
export class LocalLibrary {
  /** Tracks as the files describe them (before the user's edits). */
  private byPath = new Map<string, LocalTrack>()
  private snapshot: LocalTrack[] = []
  private readonly listeners = new Set<() => void>()
  private owner: string | null = null
  private prefs: Prefs = emptyPrefs()
  /** Number of the latest open(): a scan of a library that was closed meanwhile is dropped. */
  private openSeq = 0
  private edited = new Set<string>()
  private shown = new Map<string, LocalTrack>()

  constructor(
    private readonly bridge: LocalFilesBridge,
    private readonly notify: (message: string, kind?: 'info' | 'error') => void,
    private readonly config: Pick<ConfigBridge, 'get' | 'update'>
  ) {}

  /** Shows the library of `owner` (an account id), or an empty list for null. Quiet: no skipped-files message. */
  async open(owner: string | null): Promise<void> {
    const seq = ++this.openSeq
    this.owner = owner
    this.byPath = new Map()
    this.prefs = emptyPrefs()
    if (owner) {
      const config = await this.config.get()
      const libraries = { ...config.libraries }
      let stored = libraries[owner]
      const legacy = libraries[LEGACY_LIBRARY]
      if (!stored && legacy) {
        stored = legacy
        delete libraries[LEGACY_LIBRARY]
        libraries[owner] = legacy
      }
      if (seq !== this.openSeq) return
      this.prefs = stored
        ? { paths: [...stored.paths], edits: { ...stored.edits }, removed: new Set(stored.removed) }
        : emptyPrefs()
      await this.config.update({ libraries, lastLibraryOwner: owner })
    }
    this.changed()
    if (this.prefs.paths.length > 0) {
      await this.take(this.bridge.scan(this.prefs.paths), false, true, seq)
    }
  }

  /** Offline: the library of the account that signed in last on this computer. */
  async openLast(): Promise<void> {
    await this.open((await this.config.get()).lastLibraryOwner)
  }

  /** Sorted by title; the same array until the next change (safe for React's useSyncExternalStore). */
  get tracks(): LocalTrack[] {
    return this.snapshot
  }

  get tracksSnapshot(): LocalTrack[] {
    return this.snapshot
  }

  async addFiles(): Promise<void> {
    const result = await this.bridge.pickFiles()
    await this.remember(result.tracks.map((t) => t.path))
    await this.take(Promise.resolve(result), true)
  }

  async addFolder(): Promise<void> {
    const { folder, ...result } = await this.bridge.pickFolder()
    if (folder) await this.remember([folder])
    await this.take(Promise.resolve(result), true)
  }

  /** Files or folders dropped onto the window: they join the library like the ones from the dialogs. */
  async dropPaths(paths: string[]): Promise<void> {
    const real = paths.filter((p) => p.length > 0)
    if (real.length > 0) {
      await this.remember(real)
      await this.take(this.bridge.scan(real), true)
    }
  }

  /** "Оновити": scans the library's folders and files again and reports what it skipped. */
  rescan(): Promise<void> {
    return this.take(this.bridge.scan(this.prefs.paths), false)
  }

  /** Renames a track inside the app. The title must not be empty; an empty album means "no album". */
  async edit(path: string, edit: LocalTrackEdit): Promise<void> {
    const title = edit.title.trim()
    if (title.length === 0) throw new Error('title is empty')
    const album = edit.album?.trim() || null
    this.prefs.edits = { ...this.prefs.edits, [path]: { title, artist: edit.artist.trim(), album } }
    await this.persist()
    this.changed()
  }

  /** Drops the edit: the track shows the tags of its file again. */
  async resetEdit(path: string): Promise<void> {
    const { [path]: _dropped, ...rest } = this.prefs.edits
    this.prefs.edits = rest
    await this.persist()
    this.changed()
  }

  /** Hides a track from the section; the file stays on disk. Adding the file again brings it back. */
  async remove(path: string): Promise<void> {
    this.prefs.removed.add(path)
    await this.persist()
    this.changed()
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
    const result = await this.bridge.scan(paths)
    return new Map(result.tracks.map((t) => [t.path, withEdit(t, this.prefs.edits[t.path])]))
  }

  /** The user's edit put on a track found elsewhere (a queue restored from the saved player state). */
  async apply(track: LocalTrack): Promise<LocalTrack> {
    return withEdit(track, this.prefs.edits[track.path])
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  /** `chosen`: the user picked these files now, so the ones removed earlier come back. */
  private async take(scan: Promise<ScanResult>, chosen: boolean, quiet = false, seq = this.openSeq): Promise<void> {
    const result = await scan
    if (seq !== this.openSeq) return
    for (const track of result.tracks) {
      this.byPath.set(track.path, track)
    }
    if (chosen && result.tracks.some((t) => this.prefs.removed.has(t.path))) {
      result.tracks.forEach((t) => this.prefs.removed.delete(t.path))
      await this.persist()
    }
    const summary = quiet ? null : skippedSummary(result.skipped)
    if (summary) {
      this.notify(summary, 'error')
    }
    this.changed()
  }

  /** Adds folders or files to the library's list, so they are scanned again when it opens. */
  private async remember(paths: string[]): Promise<void> {
    const fresh = paths.filter((p) => !this.prefs.paths.includes(p))
    if (fresh.length === 0) return
    this.prefs.paths = [...this.prefs.paths, ...fresh]
    await this.persist()
  }

  /** Writes this account's library into the config (other accounts' libraries are kept as they are). */
  private async persist(): Promise<void> {
    if (!this.owner) return
    const stored: LocalLibraryPrefs = {
      paths: this.prefs.paths,
      edits: this.prefs.edits,
      removed: [...this.prefs.removed]
    }
    const config = await this.config.get()
    await this.config.update({ libraries: { ...config.libraries, [this.owner]: stored } })
  }

  private changed(): void {
    const prefs = this.prefs
    this.edited = new Set(Object.keys(prefs.edits))
    this.snapshot = [...this.byPath.values()]
      .filter((t) => !prefs.removed.has(t.path))
      .map((t) => withEdit(t, prefs.edits[t.path]))
      .sort((a, b) => a.title.localeCompare(b.title, 'uk'))
    this.shown = new Map(this.snapshot.map((t) => [t.path, t]))
    this.listeners.forEach((cb) => cb())
  }
}

function withEdit(track: LocalTrack, edit: LocalTrackEdit | undefined): LocalTrack {
  return edit ? { ...track, ...edit } : track
}
