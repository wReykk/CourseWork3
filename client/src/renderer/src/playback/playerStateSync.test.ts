import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@renderer/api/errors'
import type { PlayerStateDto } from '@renderer/api/types'
import { PlaybackQueue } from './PlaybackQueue'
import { PlayerController } from './PlayerController'
import { PlayerStateSync } from './playerStateSync'
import { FakeFacade, catalogItem } from './testing'

function snapshot(updatedAt: string, positionSec = 0): PlayerStateDto {
  return {
    currentItem: null,
    positionSec,
    volume: 1,
    shuffle: false,
    repeatMode: 'OFF',
    queue: [],
    eq: null,
    updatedAt
  }
}

function setup(opts: { loggedIn?: boolean; server?: () => Promise<PlayerStateDto | null>; file?: PlayerStateDto | null } = {}) {
  const facade = new FakeFacade()
  const controller = new PlayerController({
    facade,
    queue: new PlaybackQueue(),
    recordListen: async () => {},
    notify: () => {}
  })
  const fileSaves: PlayerStateDto[] = []
  const serverSaves: PlayerStateDto[] = []
  const sync = new PlayerStateSync({
    controller,
    eq: () => ({ enabled: true, presetId: null, preampDb: -2, bandGains: Array(10).fill(1) }),
    file: {
      load: async () => opts.file ?? null,
      save: async (s) => {
        fileSaves.push(s)
      }
    },
    server: {
      get: opts.server ?? (async () => null),
      save: async (s) => {
        serverSaves.push(s)
        return s
      }
    },
    loggedIn: () => opts.loggedIn ?? true,
    now: () => new Date('2026-12-01T12:00:00Z')
  })
  return { facade, controller, sync, fileSaves, serverSaves }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('PlayerStateSync', () => {
  it('newer wins: server', async () => {
    const { sync } = setup({
      server: async () => snapshot('2026-12-01T11:00:00Z', 5),
      file: snapshot('2026-12-01T10:00:00Z', 9)
    })

    await expect(sync.loadInitial()).resolves.toMatchObject({ positionSec: 5 })
  })

  it('newer wins: file', async () => {
    const { sync } = setup({
      server: async () => snapshot('2026-12-01T09:00:00Z', 5),
      file: snapshot('2026-12-01T10:00:00Z', 9)
    })

    await expect(sync.loadInitial()).resolves.toMatchObject({ positionSec: 9 })
  })

  it('offline uses file', async () => {
    const { sync } = setup({
      server: async () => {
        throw ApiError.network()
      },
      file: snapshot('2026-12-01T10:00:00Z', 9)
    })

    await expect(sync.loadInitial()).resolves.toMatchObject({ positionSec: 9 })
  })

  it('204 from server uses file; nothing anywhere → null', async () => {
    const withFile = setup({ server: async () => null, file: snapshot('2026-12-01T10:00:00Z', 9) })
    await expect(withFile.sync.loadInitial()).resolves.toMatchObject({ positionSec: 9 })

    const empty = setup({ server: async () => null, file: null })
    await expect(empty.sync.loadInitial()).resolves.toBeNull()
  })

  it('logged out: server is not asked', async () => {
    const server = vi.fn(async () => snapshot('2026-12-01T11:00:00Z', 5))
    const { sync } = setup({ loggedIn: false, server, file: snapshot('2026-12-01T10:00:00Z', 9) })

    await expect(sync.loadInitial()).resolves.toMatchObject({ positionSec: 9 })
    expect(server).not.toHaveBeenCalled()
  })

  it('throttled to 15s', async () => {
    const { controller, sync, fileSaves, serverSaves } = setup()
    sync.start()

    await controller.playList([catalogItem('a')], 0)
    controller.setVolume(0.5)
    controller.seek(10)
    await vi.advanceTimersByTimeAsync(14_999)
    expect(fileSaves).toHaveLength(0)

    await vi.advanceTimersByTimeAsync(1)
    expect(fileSaves).toHaveLength(1)
    expect(serverSaves).toHaveLength(1)
    expect(fileSaves[0]).toMatchObject({ volume: 0.5, positionSec: 10, updatedAt: '2026-12-01T12:00:00.000Z' })

    await vi.advanceTimersByTimeAsync(60_000)
    expect(fileSaves).toHaveLength(1)
  })

  it('flush on quit writes both, with the equalizer', async () => {
    const { controller, sync, fileSaves, serverSaves } = setup()
    sync.start()
    await controller.playList([catalogItem('a')], 0)

    await sync.flush()

    expect(fileSaves).toHaveLength(1)
    expect(serverSaves).toHaveLength(1)
    expect(fileSaves[0]?.eq).toMatchObject({ preampDb: -2 })
    await vi.advanceTimersByTimeAsync(20_000)
    expect(fileSaves).toHaveLength(1)
  })

  it('logged out writes only file', async () => {
    const { sync, fileSaves, serverSaves } = setup({ loggedIn: false })

    await sync.flush()

    expect(fileSaves).toHaveLength(1)
    expect(serverSaves).toHaveLength(0)
  })

  it('server failure on save does not lose the file copy', async () => {
    const { sync, fileSaves } = setup()
    ;(sync as unknown as { deps: { server: { save: () => Promise<never> } } }).deps.server.save = async () => {
      throw ApiError.network()
    }

    await expect(sync.flush()).resolves.toBeUndefined()
    expect(fileSaves).toHaveLength(1)
  })
})
