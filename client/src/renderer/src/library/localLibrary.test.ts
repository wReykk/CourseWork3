import { describe, expect, it, vi } from 'vitest'
import { LEGACY_LIBRARY, type AppConfig, type ConfigBridge, type LocalFilesBridge, type LocalLibraryPrefs } from '@shared/bridge'
import type { LocalTrack, ScanResult } from '@shared/types'
import { LocalLibrary, findLocal, skippedSummary, sortLocal } from './localLibrary'

function track(path: string): LocalTrack {
  return {
    path,
    title: path,
    artist: 'A',
    album: null,
    durationSec: 1,
    format: 'MP3',
    codec: null,
    bitrateKbps: null,
    sampleRateHz: null
  }
}

/** Every dialog and scan answers with `result`; the folder dialog picks C:/m. */
function bridge(result: ScanResult): LocalFilesBridge & { scan: ReturnType<typeof vi.fn> } {
  return {
    pickFiles: vi.fn(async () => result),
    pickFolder: vi.fn(async () => ({ ...result, folder: 'C:/m' })),
    scan: vi.fn(async () => result),
    pathForFile: () => ''
  }
}

function lib(prefs: Partial<LocalLibraryPrefs> = {}): LocalLibraryPrefs {
  return { paths: [], edits: {}, removed: [], ...prefs }
}

function config(
  libraries: Record<string, LocalLibraryPrefs> = {},
  lastLibraryOwner: string | null = null
): ConfigBridge & { saved: AppConfig } {
  const fake = {
    saved: { serverUrl: '', theme: 'light', cachedPresets: [], libraries, lastLibraryOwner } as AppConfig,
    get: vi.fn(async () => fake.saved),
    update: vi.fn(async (patch: Partial<AppConfig>) => {
      fake.saved = { ...fake.saved, ...patch }
      return fake.saved
    })
  }
  return fake
}

/** A library opened for user u1, as after sign-in. */
async function opened(b: LocalFilesBridge, cfg = config(), notify = vi.fn()) {
  const library = new LocalLibrary(b, notify, cfg)
  await library.open('u1')
  return library
}

const A = 'C:/m/a.mp3'
const B = 'C:/m/b.mp3'

describe('localLibrary', () => {
  it('skipped summary message: damaged audio is named, pictures and text next to the music are not', async () => {
    const notify = vi.fn()
    const library = await opened(
      bridge({
        tracks: [track('C:/m/ok.mp3')],
        skipped: [
          { path: 'C:/m/Битий файл.flac', reason: 'UNREADABLE' },
          { path: 'C:/m/notes.txt', reason: 'UNSUPPORTED' },
          { path: 'C:/m/cover.jpg', reason: 'UNSUPPORTED' }
        ]
      }),
      config(),
      notify
    )

    await library.addFolder()

    const message = notify.mock.calls[0]?.[0] as string
    expect(message).toBe('Пропущено 1 файл(ів): Битий файл.flac')
  })

  it('only pictures and text skipped: nothing to report', async () => {
    const notify = vi.fn()
    const library = await opened(
      bridge({ tracks: [], skipped: [{ path: 'C:/m/cover.jpg', reason: 'UNSUPPORTED' }] }),
      config(),
      notify
    )

    await library.addFolder()

    expect(notify).not.toHaveBeenCalled()
  })

  it('a long list of skipped files names three and counts the rest', () => {
    const skipped = ['a', 'b', 'c', 'd', 'e'].map((n) => ({ path: `C:/m/${n}.mp3`, reason: 'UNREADABLE' as const }))

    expect(skippedSummary(skipped)).toBe('Пропущено 5 файл(ів): a.mp3, b.mp3, c.mp3 та ще 2')
  })

  it('opening the library at sign-in is quiet; a rescan the user asked for reports', async () => {
    const notify = vi.fn()
    const b = bridge({ tracks: [], skipped: [{ path: 'C:/m/bad.mp3', reason: 'UNREADABLE' }] })
    const library = await opened(b, config({ u1: lib({ paths: ['C:/m'] }) }), notify)
    expect(b.scan).toHaveBeenCalledWith(['C:/m'])
    expect(notify).not.toHaveBeenCalled()

    await library.rescan()
    expect(notify).toHaveBeenCalledTimes(1)
  })

  it('summary text', () => {
    expect(skippedSummary([])).toBeNull()
    expect(skippedSummary([{ path: '/a/b.wma', reason: 'UNSUPPORTED' }])).toBe('Пропущено 1 файл(ів): b.wma')
  })

  it('adds tracks once per path, sorted by title', async () => {
    const result = { tracks: [track('C:/m/b.mp3'), track('C:/m/a.mp3')], skipped: [] }
    const library = await opened(bridge(result))
    const changed = vi.fn()
    library.onChange(changed)

    await library.addFiles()
    await library.dropPaths(['C:/m'])

    expect(library.tracks.map((t) => t.path)).toEqual(['C:/m/a.mp3', 'C:/m/b.mp3'])
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('nothing dropped → no scan', async () => {
    const b = bridge({ tracks: [], skipped: [] })
    const library = await opened(b)

    await library.dropPaths([])

    expect(b.scan).not.toHaveBeenCalled()
  })

  describe('each account has its own library', () => {
    it('a folder added by one account is remembered for it and not shown to another', async () => {
      const cfg = config()
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }), cfg)
      await library.addFolder()
      expect(cfg.saved.libraries['u1']?.paths).toEqual(['C:/m'])

      await library.open('u2')

      expect(library.tracks).toEqual([])
      expect(cfg.saved.libraries['u2']).toBeUndefined()
    })

    it('files added one by one are remembered too and come back at the next sign-in', async () => {
      const cfg = config()
      const b = bridge({ tracks: [track(A)], skipped: [] })
      const library = await opened(b, cfg)
      await library.addFiles()

      const again = new LocalLibrary(b, vi.fn(), cfg)
      await again.open('u1')

      expect(cfg.saved.libraries['u1']?.paths).toEqual([A])
      expect(again.tracks.map((t) => t.path)).toEqual([A])
    })

    it('signed out: the list is empty; offline: the library of the account that signed in last', async () => {
      const cfg = config({ u1: lib({ paths: ['C:/m'] }) })
      const b = bridge({ tracks: [track(A)], skipped: [] })
      const library = await opened(b, cfg)
      expect(cfg.saved.lastLibraryOwner).toBe('u1')

      await library.open(null)
      expect(library.tracks).toEqual([])

      await library.openLast()
      expect(library.tracks.map((t) => t.path)).toEqual([A])
    })

    it('a library saved before accounts were separated goes to the first account that signs in', async () => {
      const cfg = config({ [LEGACY_LIBRARY]: lib({ paths: ['C:/m'] }) })
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }), cfg)

      expect(library.tracks.map((t) => t.path)).toEqual([A])
      expect(cfg.saved.libraries['u1']?.paths).toEqual(['C:/m'])
      expect(cfg.saved.libraries[LEGACY_LIBRARY]).toBeUndefined()
    })
  })

  describe('editing and removing (only inside the app, files stay untouched)', () => {
    it('an edit changes title, artist and album, is saved and survives a rescan', async () => {
      const cfg = config()
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }), cfg)
      await library.addFiles()

      await library.edit(A, { title: ' Нова назва ', artist: 'Гурт', album: 'Альбом' })
      await library.rescan()

      expect(library.tracks[0]).toMatchObject({ path: A, title: 'Нова назва', artist: 'Гурт', album: 'Альбом' })
      expect(library.isEdited(A)).toBe(true)
      expect(cfg.saved.libraries['u1']?.edits[A]).toEqual({ title: 'Нова назва', artist: 'Гурт', album: 'Альбом' })
    })

    it('edits saved earlier apply to scanned tracks; an empty album becomes null', async () => {
      const cfg = config({
        u1: lib({ paths: [A], edits: { [A]: { title: 'З конфігу', artist: '', album: null } } })
      })
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }), cfg)
      expect(library.tracks[0]?.title).toBe('З конфігу')

      await library.edit(A, { title: 'Ще', artist: 'X', album: '  ' })

      expect(library.tracks[0]).toMatchObject({ title: 'Ще', artist: 'X', album: null })
    })

    it('reset brings back the tags from the file', async () => {
      const cfg = config()
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }), cfg)
      await library.addFiles()
      await library.edit(A, { title: 'Інша', artist: 'B', album: null })

      await library.resetEdit(A)

      expect(library.tracks[0]).toEqual(track(A))
      expect(library.isEdited(A)).toBe(false)
      expect(cfg.saved.libraries['u1']?.edits).toEqual({})
    })

    it('an empty title is refused', async () => {
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }))
      await library.addFiles()

      await expect(library.edit(A, { title: '  ', artist: '', album: null })).rejects.toThrow()
      expect(library.tracks[0]?.title).toBe(A)
    })

    it('a removed track leaves the list, stays hidden after a rescan of saved folders', async () => {
      const cfg = config()
      const library = await opened(bridge({ tracks: [track(A), track(B)], skipped: [] }), cfg)
      await library.addFolder()

      await library.remove(A)
      await library.rescan()

      expect(library.tracks.map((t) => t.path)).toEqual([B])
      expect(cfg.saved.libraries['u1']?.removed).toEqual([A])
    })

    it('adding the file again on purpose brings it back', async () => {
      const cfg = config({ u1: lib({ paths: ['C:/m'], removed: [A] }) })
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }), cfg)
      expect(library.tracks).toEqual([])

      await library.addFiles()

      expect(library.tracks.map((t) => t.path)).toEqual([A])
      expect(cfg.saved.libraries['u1']?.removed).toEqual([])
    })

    it('find gives the track as the list shows it (with the edit), or undefined', async () => {
      const library = await opened(bridge({ tracks: [track(A)], skipped: [] }))
      await library.addFiles()
      await library.edit(A, { title: 'Нова', artist: 'R', album: null })

      expect(library.find(A)?.title).toBe('Нова')
      expect(library.find(B)).toBeUndefined()
    })

    it('apply puts the edit on a track found elsewhere (a restored queue)', async () => {
      const library = await opened(
        bridge({ tracks: [], skipped: [] }),
        config({ u1: lib({ edits: { [A]: { title: 'T', artist: 'R', album: null } } }) })
      )

      await expect(library.apply(track(A))).resolves.toMatchObject({ title: 'T', artist: 'R' })
    })
  })

  describe('search and sort on the local files page', () => {
    const songs: LocalTrack[] = [
      { ...track('C:/m/1.mp3'), title: 'Apple', artist: 'Charli XCX', album: 'BRAT', durationSec: 152 },
      { ...track('C:/m/2.mp3'), title: 'Seashore', artist: 'Mitski', album: null, durationSec: 90 },
      { ...track('C:/m/3.mp3'), title: 'Club classics', artist: 'Charli XCX', album: 'BRAT', durationSec: 154 }
    ]

    it('finds by title, artist or album, ignoring case and extra spaces', () => {
      expect(findLocal(songs, '  charli ').map((t) => t.title)).toEqual(['Apple', 'Club classics'])
      expect(findLocal(songs, 'brat').map((t) => t.title)).toEqual(['Apple', 'Club classics'])
      expect(findLocal(songs, 'SEA').map((t) => t.title)).toEqual(['Seashore'])
      expect(findLocal(songs, '')).toEqual(songs)
    })

    it('sorts by title, artist, album or duration without changing the list it got', () => {
      expect(sortLocal(songs, 'title').map((t) => t.title)).toEqual(['Apple', 'Club classics', 'Seashore'])
      expect(sortLocal(songs, 'artist').map((t) => t.artist)).toEqual(['Charli XCX', 'Charli XCX', 'Mitski'])
      expect(sortLocal(songs, 'album').map((t) => t.title)).toEqual(['Apple', 'Club classics', 'Seashore'])
      expect(sortLocal(songs, 'duration').map((t) => t.durationSec)).toEqual([90, 152, 154])
      expect(songs.map((t) => t.title)).toEqual(['Apple', 'Seashore', 'Club classics'])
    })
  })

  it('resolve: files of a playlist found on this computer (with the user edit), the rest are missing', async () => {
    const b = bridge({ tracks: [track('C:/m/a.mp3')], skipped: [{ path: 'C:/m/gone.mp3', reason: 'UNREADABLE' }] })
    const library = await opened(
      b,
      config({ u1: lib({ edits: { 'C:/m/a.mp3': { title: 'Нова', artist: 'R', album: null } } }) })
    )

    const found = await library.resolve(['C:/m/a.mp3', 'C:/m/gone.mp3'])

    expect(b.scan).toHaveBeenCalledWith(['C:/m/a.mp3', 'C:/m/gone.mp3'])
    expect(found.get('C:/m/a.mp3')?.title).toBe('Нова')
    expect(found.has('C:/m/gone.mp3')).toBe(false)
    expect(library.tracks).toEqual([])
  })
})
