import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@renderer/api/errors'
import type { EqPresetDto, EqPresetRequest } from '@renderer/api/types'
import type { AppConfig } from '@shared/bridge'
import { BUILTIN_PRESETS, PresetStore } from './presets'

const mine: EqPresetDto = { id: 'm1', name: 'Мій', preampDb: 1, bandGains: Array(10).fill(2), builtIn: false }

function config(cached: EqPresetDto[] = []) {
  let value: AppConfig = { serverUrl: 'x', theme: 'light', localFolders: [], cachedPresets: cached, localEdits: {}, localRemoved: [] }
  return {
    get: vi.fn(async () => value),
    update: vi.fn(async (patch: Partial<AppConfig>) => (value = { ...value, ...patch }))
  }
}

function api(list: () => Promise<EqPresetDto[]>) {
  return {
    list,
    create: vi.fn(async (r: EqPresetRequest): Promise<EqPresetDto> => {
      if (r.name === 'Мій') throw new ApiError(409, 'PRESET_NAME_TAKEN', 'Пресет з такою назвою вже існує')
      return { id: 'new', builtIn: false, ...r }
    }),
    update: vi.fn(async (id: string, r: EqPresetRequest): Promise<EqPresetDto> => ({ id, builtIn: false, ...r })),
    remove: vi.fn(async () => {})
  }
}

describe('PresetStore', () => {
  it('online result is cached', async () => {
    const cfg = config()
    const store = new PresetStore(api(async () => [...BUILTIN_PRESETS, mine]), cfg)

    const presets = await store.load()

    expect(presets).toContain(mine)
    expect(cfg.update).toHaveBeenCalledWith({ cachedPresets: presets })
  })

  it('offline returns cache', async () => {
    const store = new PresetStore(
      api(async () => {
        throw ApiError.network()
      }),
      config([mine])
    )

    await expect(store.load()).resolves.toEqual([mine])
  })

  it('offline without cache returns built-ins', async () => {
    const store = new PresetStore(
      api(async () => {
        throw ApiError.network()
      }),
      config()
    )

    const presets = await store.load()

    expect(presets).toHaveLength(8)
    expect(presets[0]).toMatchObject({ name: 'Flat', preampDb: 0, bandGains: Array(10).fill(0), builtIn: true })
    expect(presets.map((p) => p.name)).toEqual([
      'Flat',
      'Rock',
      'Pop',
      'Jazz',
      'Classical',
      'Bass Boost',
      'Vocal',
      'Electronic'
    ])
    expect(presets.find((p) => p.name === 'Rock')).toMatchObject({ preampDb: -2, bandGains: [5, 4, 3, 1, -1, -1, 1, 3, 4, 5] })
  })

  it('name taken surfaces message', async () => {
    const store = new PresetStore(api(async () => []), config())

    const error = await store
      .saveAs('Мій', { enabled: true, preampDb: 0, bandGains: Array(10).fill(0) })
      .catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ code: 'PRESET_NAME_TAKEN', message: 'Пресет з такою назвою вже існує' })
  })

  it('saveAs sends only preset fields', async () => {
    const a = api(async () => [])
    const store = new PresetStore(a, config())

    await store.saveAs('  Вечір ', { enabled: false, preampDb: 3, bandGains: Array(10).fill(1) })

    expect(a.create).toHaveBeenCalledWith({ name: 'Вечір', preampDb: 3, bandGains: Array(10).fill(1) })
  })

  it('other errors are not hidden by the cache', async () => {
    const store = new PresetStore(
      api(async () => {
        throw new ApiError(500, 'INTERNAL_ERROR', 'boom')
      }),
      config([mine])
    )

    await expect(store.load()).rejects.toMatchObject({ code: 'INTERNAL_ERROR' })
  })
})
