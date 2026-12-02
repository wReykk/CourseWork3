import { describe, expect, it, vi } from 'vitest'
import type { EqPresetDto } from '@renderer/api/types'
import { EqualizerModel } from './EqualizerModel'

const rock: EqPresetDto = {
  id: 'rock',
  name: 'Rock',
  preampDb: -2,
  bandGains: [5, 4, 3, 1, -1, -1, 1, 3, 4, 5],
  builtIn: true
}

describe('EqualizerModel', () => {
  it('starts flat and enabled', () => {
    expect(new EqualizerModel().settings).toEqual({
      enabled: true,
      preampDb: 0,
      bandGains: Array(10).fill(0),
      presetId: null
    })
  })

  it('cancel restores snapshot', () => {
    const eq = new EqualizerModel()
    eq.applyPreset(rock)
    const memento = eq.createMemento()

    eq.setBand(0, 1)
    eq.setBand(4, -7)
    eq.setBand(9, 12)
    eq.setPreamp(6)
    eq.restore(memento)

    expect(eq.settings).toEqual({ enabled: true, preampDb: -2, bandGains: rock.bandGains, presetId: 'rock' })
  })

  it('memento is not affected by later changes', () => {
    const eq = new EqualizerModel()
    const memento = eq.createMemento()
    eq.setBand(2, 5)
    const second = eq.createMemento()
    eq.setBand(2, 7)

    eq.restore(second)
    expect(eq.settings.bandGains[2]).toBe(5)
    eq.restore(memento)
    expect(eq.settings.bandGains[2]).toBe(0)
  })

  it('disabling keeps values', () => {
    const eq = new EqualizerModel()
    eq.applyPreset(rock)
    const seen = vi.fn()
    eq.onChange(seen)

    eq.setEnabled(false)
    expect(eq.settings.bandGains).toEqual(rock.bandGains)
    expect(seen).toHaveBeenLastCalledWith(expect.objectContaining({ enabled: false, bandGains: rock.bandGains }))

    eq.setEnabled(true)
    expect(eq.settings).toMatchObject({ enabled: true, bandGains: rock.bandGains, presetId: 'rock' })
  })

  it('clamps', () => {
    const eq = new EqualizerModel()

    eq.setBand(0, 30)
    eq.setBand(1, -30)
    eq.setPreamp(-99)

    expect(eq.settings.bandGains.slice(0, 2)).toEqual([12, -12])
    expect(eq.settings.preampDb).toBe(-12)
  })

  it('manual change clears presetId', () => {
    const eq = new EqualizerModel()
    eq.applyPreset(rock)
    eq.setBand(3, 2)
    expect(eq.settings.presetId).toBeNull()

    eq.applyPreset(rock)
    eq.setPreamp(1)
    expect(eq.settings.presetId).toBeNull()
  })

  it('applyPreset copies gains', () => {
    const eq = new EqualizerModel()
    const preset = { ...rock, bandGains: [...rock.bandGains] }

    eq.applyPreset(preset)
    preset.bandGains[0] = 99

    expect(eq.settings).toMatchObject({ preampDb: -2, presetId: 'rock' })
    expect(eq.settings.bandGains[0]).toBe(5)
  })

  it('every change notifies synchronously', () => {
    const eq = new EqualizerModel()
    const seen = vi.fn()
    eq.onChange(seen)

    eq.setBand(0, 3)
    expect(seen).toHaveBeenCalledTimes(1)
    eq.setPreamp(1)
    eq.setEnabled(false)
    eq.applyPreset(rock)
    eq.restore(eq.createMemento())
    expect(seen).toHaveBeenCalledTimes(5)
  })

  it('state roundtrip for the player snapshot', () => {
    const eq = new EqualizerModel()
    eq.applyPreset(rock)
    eq.setEnabled(false)

    const other = new EqualizerModel()
    other.loadState(eq.toState())

    expect(other.settings).toEqual(eq.settings)
    other.loadState(null)
    expect(other.settings).toEqual(eq.settings)
  })
})
