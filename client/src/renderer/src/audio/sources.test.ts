import { describe, expect, it } from 'vitest'
import type { TrackDto } from '@renderer/api/types'
import type { LocalTrack } from '@shared/types'
import { resolveSource } from './sources'

const track: TrackDto = {
  id: 't1',
  title: 'Пісня',
  artists: [],
  album: null,
  trackNumber: null,
  durationSec: 120,
  genres: [],
  files: [{ id: 'f1', format: 'MP3', codec: null, bitrateKbps: 320, sampleRateHz: 44100, sizeBytes: 1 }],
  liked: false
}

const local: LocalTrack = {
  path: 'C:\\Музика\\Пісня #1.mp3',
  title: 'Пісня',
  artist: 'Хтось',
  album: null,
  durationSec: 1,
  format: 'MP3',
  codec: null,
  bitrateKbps: null,
  sampleRateHz: null
}

const session = { freshAccessToken: async () => 'tok-fresh' }

describe('resolveSource', () => {
  it('catalog url with fresh token', async () => {
    await expect(resolveSource({ kind: 'CATALOG', track }, session, 'http://srv')).resolves.toBe(
      'http://srv/api/stream/f1?token=tok-fresh'
    )
  })

  it('local url', async () => {
    const url = await resolveSource({ kind: 'LOCAL', track: local }, session, 'http://srv')

    expect(url).toBe('resonance-local://file/' + encodeURIComponent(local.path))
  })

  it('track without files → NO_AUDIO', async () => {
    await expect(
      resolveSource({ kind: 'CATALOG', track: { ...track, files: [] } }, session, 'http://srv')
    ).rejects.toMatchObject({ status: 0, code: 'NO_AUDIO' })
  })
})
