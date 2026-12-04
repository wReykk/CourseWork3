import type { EqualizerSettings } from './EqualizerModel'

/**
 * Equalizer settings at the moment the panel opened (Memento): "Скасувати" brings them back (табл. 1.8,
 * кроки 2 і 5а). Opaque: only EqualizerModel creates and reads it.
 */
export class EqMemento {
  private constructor(private readonly saved: Readonly<EqualizerSettings>) {}

  /** @internal for EqualizerModel */
  static capture(s: EqualizerSettings): EqMemento {
    return new EqMemento({ ...s, bandGains: [...s.bandGains] })
  }

  /** @internal for EqualizerModel */
  static read(m: EqMemento): EqualizerSettings {
    return { ...m.saved, bandGains: [...m.saved.bandGains] }
  }
}
