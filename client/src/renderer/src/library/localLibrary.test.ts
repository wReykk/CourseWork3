import { describe, expect, it, vi } from 'vitest'
import type { LocalFilesBridge } from '@shared/bridge'
import type { LocalTrack, ScanResult } from '@shared/types'
import { LocalLibrary, skippedSummary } from './localLibrary'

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

function bridge(result: ScanResult): LocalFilesBridge {
  return {
    pickFiles: vi.fn(async () => result),
    pickFolder: vi.fn(async () => result),
    scan: vi.fn(async () => result),
    rescanSaved: vi.fn(async () => result),
    pathForFile: () => ''
  }
}

describe('localLibrary', () => {
  it('skipped summary message', async () => {
    const notify = vi.fn()
    const library = new LocalLibrary(
      bridge({
        tracks: [track('C:\\m\\ok.mp3')],
        skipped: [
          { path: 'C:\\m\\Битий файл.flac', reason: 'UNREADABLE' },
          { path: 'C:\\m\\notes.txt', reason: 'UNSUPPORTED' }
        ]
      }),
      notify
    )

    await library.addFolder()

    const message = notify.mock.calls[0]?.[0] as string
    expect(message).toContain('2')
    expect(message).toContain('Битий файл.flac')
    expect(message).toContain('notes.txt')
  })

  it('summary text', () => {
    expect(skippedSummary([])).toBeNull()
    expect(skippedSummary([{ path: '/a/b.wma', reason: 'UNSUPPORTED' }])).toBe('Пропущено 1 файл(ів): b.wma')
  })

  it('adds tracks once per path, sorted by title', async () => {
    const result = { tracks: [track('C:\\m\\b.mp3'), track('C:\\m\\a.mp3')], skipped: [] }
    const library = new LocalLibrary(bridge(result), vi.fn())
    const changed = vi.fn()
    library.onChange(changed)

    await library.addFiles()
    await library.dropPaths(['C:\\m'])

    expect(library.tracks.map((t) => t.path)).toEqual(['C:\\m\\a.mp3', 'C:\\m\\b.mp3'])
    expect(changed).toHaveBeenCalledTimes(2)
  })

  it('nothing dropped → no scan', async () => {
    const b = bridge({ tracks: [], skipped: [] })
    const library = new LocalLibrary(b, vi.fn())

    await library.dropPaths([])

    expect(b.scan).not.toHaveBeenCalled()
  })
})
