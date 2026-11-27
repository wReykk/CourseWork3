import { uk } from '@renderer/ui/strings'
import type { LocalFilesBridge } from '@shared/bridge'
import type { LocalTrack, ScanResult, SkippedFile } from '@shared/types'

/** "Пропущено 2 файл(ів): a.wma, b.flac" — or null when nothing was skipped (табл. 1.9, 3а). */
export function skippedSummary(skipped: SkippedFile[]): string | null {
  if (skipped.length === 0) return null
  const names = skipped.map((s) => s.path.split(/[\\/]/).pop() ?? s.path)
  return uk.library.skipped(skipped.length, names.join(', '))
}

/**
 * The "Локальні файли" section: tracks from this computer (ФВ-10). Files come from the dialogs, from drag and
 * drop, and from saved folders rescanned at start. Each scan reports what it skipped.
 */
export class LocalLibrary {
  private byPath = new Map<string, LocalTrack>()
  private snapshot: LocalTrack[] = []
  private readonly listeners = new Set<() => void>()

  constructor(
    private readonly bridge: LocalFilesBridge,
    private readonly notify: (message: string, kind?: 'info' | 'error') => void
  ) {}

  /** Sorted by title; the same array until the next change (safe for React's useSyncExternalStore). */
  get tracks(): LocalTrack[] {
    return this.snapshot
  }

  get tracksSnapshot(): LocalTrack[] {
    return this.snapshot
  }

  addFiles(): Promise<void> {
    return this.take(this.bridge.pickFiles())
  }

  addFolder(): Promise<void> {
    return this.take(this.bridge.pickFolder())
  }

  async dropPaths(paths: string[]): Promise<void> {
    const real = paths.filter((p) => p.length > 0)
    if (real.length > 0) {
      await this.take(this.bridge.scan(real))
    }
  }

  /** Saved folders, at start; quiet unless something was skipped. */
  rescan(): Promise<void> {
    return this.take(this.bridge.rescanSaved())
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private async take(scan: Promise<ScanResult>): Promise<void> {
    const result = await scan
    for (const track of result.tracks) {
      this.byPath.set(track.path, track)
    }
    this.snapshot = [...this.byPath.values()].sort((a, b) => a.title.localeCompare(b.title, 'uk'))
    const summary = skippedSummary(result.skipped)
    if (summary) {
      this.notify(summary, 'error')
    }
    this.listeners.forEach((cb) => cb())
  }
}
