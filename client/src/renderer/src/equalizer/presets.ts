import { ApiError } from '@renderer/api/errors'
import type { EqPresetDto, EqPresetRequest } from '@renderer/api/types'
import type { EqSettings } from '@renderer/audio/types'
import type { AppConfig } from '@shared/bridge'

function builtIn(name: string, preampDb: number, bandGains: number[]): EqPresetDto {
  return { id: `builtin-${name.toLowerCase().replace(/\s+/g, '-')}`, name, preampDb, bandGains, builtIn: true }
}

/** The server's built-in presets (V2__seed.sql), for the first offline start before anything is cached. */
export const BUILTIN_PRESETS: readonly EqPresetDto[] = [
  builtIn('Flat', 0, [0, 0, 0, 0, 0, 0, 0, 0, 0, 0]),
  builtIn('Rock', -2, [5, 4, 3, 1, -1, -1, 1, 3, 4, 5]),
  builtIn('Pop', -1, [-1, 1, 3, 4, 4, 2, 0, -1, -1, -1]),
  builtIn('Jazz', -1, [3, 2, 1, 2, -1, -1, 0, 1, 2, 3]),
  builtIn('Classical', 0, [4, 3, 2, 1, -1, -1, 0, 2, 3, 4]),
  builtIn('Bass Boost', -4, [8, 7, 5, 3, 1, 0, 0, 0, 0, 0]),
  builtIn('Vocal', -1, [-2, -1, 0, 2, 4, 4, 3, 1, 0, -1]),
  builtIn('Electronic', -2, [5, 4, 1, 0, -2, 1, 0, 1, 4, 5])
]

export interface PresetApi {
  list(): Promise<EqPresetDto[]>
  create(body: EqPresetRequest): Promise<EqPresetDto>
  update(id: string, body: EqPresetRequest): Promise<EqPresetDto>
  remove(id: string): Promise<void>
}

export interface PresetConfig {
  get(): Promise<AppConfig>
  update(patch: Partial<AppConfig>): Promise<AppConfig>
}

/**
 * Presets from the server; the last list is cached in config.json so the equalizer works offline (НФВ-04).
 * Saving needs the server; a duplicate name comes back as ApiError PRESET_NAME_TAKEN with a message to show.
 */
export class PresetStore {
  constructor(
    private readonly api: PresetApi,
    private readonly config: PresetConfig
  ) {}

  async load(): Promise<EqPresetDto[]> {
    try {
      const presets = await this.api.list()
      await this.config.update({ cachedPresets: presets }).catch(() => undefined)
      return presets
    } catch (e) {
      if (!(e instanceof ApiError) || e.code !== 'NETWORK') {
        throw e
      }
      const cached = (await this.config.get().catch(() => null))?.cachedPresets ?? []
      return cached.length > 0 ? cached : [...BUILTIN_PRESETS]
    }
  }

  saveAs(name: string, s: EqSettings): Promise<EqPresetDto> {
    return this.api.create(request(name, s))
  }

  update(id: string, name: string, s: EqSettings): Promise<EqPresetDto> {
    return this.api.update(id, request(name, s))
  }

  remove(id: string): Promise<void> {
    return this.api.remove(id)
  }
}

function request(name: string, s: EqSettings): EqPresetRequest {
  return { name: name.trim(), preampDb: s.preampDb, bandGains: [...s.bandGains] }
}
