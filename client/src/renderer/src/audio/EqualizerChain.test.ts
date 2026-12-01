import { describe, expect, it } from 'vitest'
import { EqualizerChain } from './EqualizerChain'
import { EQ_FREQUENCIES, type EqSettings } from './types'
import { FakeAudioContext } from './testing'

function chain() {
  const ctx = new FakeAudioContext()
  const eq = new EqualizerChain(ctx as unknown as BaseAudioContext)
  return { ctx, eq }
}

const flat: EqSettings = { enabled: true, preampDb: 0, bandGains: Array(10).fill(0) }

describe('EqualizerChain', () => {
  it('builds 10 filters', () => {
    const { ctx } = chain()

    expect(ctx.filters.map((f) => f.frequency.value)).toEqual([...EQ_FREQUENCIES])
    expect(ctx.filters.map((f) => f.type)).toEqual([
      'lowshelf',
      ...Array(8).fill('peaking'),
      'highshelf'
    ])
    expect(ctx.filters.filter((f) => f.type === 'peaking').every((f) => f.Q.value === 1.4)).toBe(true)
    expect(ctx.gains).toHaveLength(1)
  })

  it('applies gains smoothly through setTargetAtTime', () => {
    const { ctx, eq } = chain()

    eq.apply({ ...flat, bandGains: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] })

    expect(ctx.filters.map((f) => f.gain.lastTarget)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])
  })

  it('clamps', () => {
    const { ctx, eq } = chain()

    eq.apply({ enabled: true, preampDb: 20, bandGains: [20, -20, 0, 0, 0, 0, 0, 0, 0, 0] })

    expect(ctx.filters[0]?.gain.lastTarget).toBe(12)
    expect(ctx.filters[1]?.gain.lastTarget).toBe(-12)
    expect(ctx.gains[0]?.gain.lastTarget).toBeCloseTo(10 ** (12 / 20))
  })

  it('disabled is flat', () => {
    const { ctx, eq } = chain()
    const loud: EqSettings = { enabled: true, preampDb: -6, bandGains: [6, 6, 6, 6, 6, 6, 6, 6, 6, 6] }

    eq.apply(loud)
    eq.apply({ ...loud, enabled: false })
    expect(ctx.filters.every((f) => f.gain.lastTarget === 0)).toBe(true)
    expect(ctx.gains[0]?.gain.lastTarget).toBe(1)

    eq.apply(loud)
    expect(ctx.filters.every((f) => f.gain.lastTarget === 6)).toBe(true)
    expect(ctx.gains[0]?.gain.lastTarget).toBeCloseTo(10 ** (-6 / 20))
  })
})
