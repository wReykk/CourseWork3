import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { LEGACY_LIBRARY } from '@shared/bridge'
import { DEFAULT_CONFIG, readConfig, updateConfig } from './config'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'resonance-config-'))
})

describe('config', () => {
  it('defaults when missing', async () => {
    await expect(readConfig(dir)).resolves.toEqual(DEFAULT_CONFIG)
    expect(DEFAULT_CONFIG).toEqual({
      serverUrl: 'http://localhost:8080',
      theme: 'light',
      cachedPresets: [],
      libraries: {},
      lastLibraryOwner: null
    })
  })

  it('corrupt JSON falls back to defaults', async () => {
    await writeFile(join(dir, 'config.json'), '{oops')

    await expect(readConfig(dir)).resolves.toEqual(DEFAULT_CONFIG)
  })

  it('update merges and persists', async () => {
    await updateConfig(dir, { theme: 'dark' })
    const updated = await updateConfig(dir, { serverUrl: 'http://192.168.0.5:8080' })

    expect(updated).toEqual({ ...DEFAULT_CONFIG, theme: 'dark', serverUrl: 'http://192.168.0.5:8080' })
    expect(JSON.parse(await readFile(join(dir, 'config.json'), 'utf8'))).toEqual(updated)
  })

  it('unknown or wrongly typed fields are ignored', async () => {
    await writeFile(join(dir, 'config.json'), JSON.stringify({ theme: 'purple', serverUrl: 5, extra: 1 }))

    await expect(readConfig(dir)).resolves.toEqual(DEFAULT_CONFIG)
  })
  it('local libraries are kept per account, broken entries dropped', async () => {
    await writeFile(
      join(dir, 'config.json'),
      JSON.stringify({
        libraries: {
          u1: {
            paths: ['C:\\m', 3],
            edits: {
              'C:\\m\\a.mp3': { title: 'Нова назва', artist: 'Гурт', album: null },
              'C:\\m\\b.mp3': { title: 5 },
              'C:\\m\\c.mp3': 'oops'
            },
            removed: ['C:\\m\\d.mp3', 7]
          },
          broken: 'oops'
        },
        lastLibraryOwner: 'u1'
      })
    )

    const config = await readConfig(dir)

    expect(config.libraries).toEqual({
      u1: {
        paths: ['C:\\m'],
        edits: { 'C:\\m\\a.mp3': { title: 'Нова назва', artist: 'Гурт', album: null } },
        removed: ['C:\\m\\d.mp3']
      }
    })
    expect(config.lastLibraryOwner).toBe('u1')
  })

  it('the shared library of an older version becomes the legacy library (the next account to sign in takes it)', async () => {
    await writeFile(
      join(dir, 'config.json'),
      JSON.stringify({
        localFolders: ['C:\\m'],
        localEdits: { 'C:\\m\\a.mp3': { title: 'T', artist: 'A', album: null } },
        localRemoved: ['C:\\m\\d.mp3']
      })
    )

    const config = await readConfig(dir)

    expect(config.libraries).toEqual({
      [LEGACY_LIBRARY]: {
        paths: ['C:\\m'],
        edits: { 'C:\\m\\a.mp3': { title: 'T', artist: 'A', album: null } },
        removed: ['C:\\m\\d.mp3']
      }
    })
  })
})
