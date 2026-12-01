import { mkdtemp, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import type { PlayerStateDto } from '@shared/dto'
import { readState, writeState } from './stateFile'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'resonance-state-'))
})

const snapshot: PlayerStateDto = {
  currentItem: { kind: 'LOCAL', localPath: 'C:\\Музика\\пісня #1.mp3', title: 'Пісня' },
  positionSec: 73.5,
  volume: 0.4,
  shuffle: true,
  repeatMode: 'ALL',
  queue: [{ kind: 'CATALOG', trackId: 't1', title: 'Трек' }],
  eq: null,
  updatedAt: '2026-12-01T10:00:00Z'
}

describe('state file', () => {
  it('roundtrip', async () => {
    await writeState(dir, snapshot)

    await expect(readState(dir)).resolves.toEqual(snapshot)
  })

  it('missing file → null', async () => {
    await expect(readState(dir)).resolves.toBeNull()
  })

  it('corrupt file → null', async () => {
    await writeFile(join(dir, 'state.json'), '{"positionSec": ')

    await expect(readState(dir)).resolves.toBeNull()
  })
})
