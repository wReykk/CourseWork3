import { mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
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
      localFolders: [],
      cachedPresets: [],
      localEdits: {},
      localRemoved: []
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
  it('local edits and removed paths are kept, broken entries dropped', async () => {
    await writeFile(
      join(dir, 'config.json'),
      JSON.stringify({
        localEdits: {
          'C:\\m\\a.mp3': { title: 'Нова назва', artist: 'Гурт', album: null },
          'C:\\m\\b.mp3': { title: 5 },
          'C:\\m\\c.mp3': 'oops'
        },
        localRemoved: ['C:\\m\\d.mp3', 7]
      })
    )

    const config = await readConfig(dir)

    expect(config.localEdits).toEqual({ 'C:\\m\\a.mp3': { title: 'Нова назва', artist: 'Гурт', album: null } })
    expect(config.localRemoved).toEqual(['C:\\m\\d.mp3'])
  })
})
