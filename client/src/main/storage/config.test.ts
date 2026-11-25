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
      cachedPresets: []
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
})
