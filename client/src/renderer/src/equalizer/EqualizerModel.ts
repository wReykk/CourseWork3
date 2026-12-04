import type { EqPresetDto, EqStateDto } from '@renderer/api/types'
import { EQ_FREQUENCIES, clampDb, type EqSettings } from '@renderer/audio/types'
import { EqMemento } from './EqMemento'

export type EqualizerSettings = EqSettings & { presetId: string | null }

const BANDS = EQ_FREQUENCIES.length

/**
 * The equalizer's values (what the sliders show). Every change notifies subscribers synchronously, and the
 * audio facade subscribes, so a slider moves the sound at once (НФВ-03). Switching the equalizer off keeps
 * the values; it only makes the audio chain flat.
 */
export class EqualizerModel {
  private value: EqualizerSettings = { enabled: true, preampDb: 0, bandGains: Array(BANDS).fill(0), presetId: null }
  private readonly listeners = new Set<(s: EqualizerSettings) => void>()

  get settings(): EqualizerSettings {
    return this.value
  }

  setBand(index: number, db: number): void {
    if (index < 0 || index >= BANDS) return
    const bandGains = [...this.value.bandGains]
    bandGains[index] = clampDb(db)
    this.set({ ...this.value, bandGains, presetId: null })
  }

  setPreamp(db: number): void {
    this.set({ ...this.value, preampDb: clampDb(db), presetId: null })
  }

  setEnabled(on: boolean): void {
    this.set({ ...this.value, enabled: on })
  }

  applyPreset(preset: EqPresetDto): void {
    this.set({
      ...this.value,
      preampDb: clampDb(preset.preampDb),
      bandGains: normalize(preset.bandGains),
      presetId: preset.id
    })
  }

  createMemento(): EqMemento {
    return EqMemento.capture(this.value)
  }

  restore(m: EqMemento): void {
    this.set(EqMemento.read(m))
  }

  /** For the player snapshot (ФВ-29). */
  toState(): EqStateDto {
    const { enabled, presetId, preampDb, bandGains } = this.value
    return { enabled, presetId, preampDb, bandGains: [...bandGains] }
  }

  /** Takes the equalizer part of a restored player snapshot; null leaves the settings as they are. */
  loadState(state: EqStateDto | null): void {
    if (!state) return
    this.set({
      enabled: Boolean(state.enabled),
      presetId: state.presetId ?? null,
      preampDb: clampDb(state.preampDb),
      bandGains: normalize(state.bandGains)
    })
  }

  onChange(cb: (s: EqualizerSettings) => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private set(next: EqualizerSettings): void {
    this.value = next
    this.listeners.forEach((cb) => cb(next))
  }
}

function normalize(gains: readonly number[] | undefined): number[] {
  return Array.from({ length: BANDS }, (_, i) => clampDb(gains?.[i] ?? 0))
}
