import { describe, expect, it } from 'vitest'
import {
  RepeatAllIterator,
  RepeatOneIterator,
  SequentialIterator,
  ShuffleIterator,
  createIterator,
  type PlaybackIterator
} from './iterators'
import { seeded } from './random'

/** Calls `step` until it returns null or `max` times; collects the indexes. */
function drain(it: PlaybackIterator, step: 'next' | 'skip' = 'next', max = 1000): number[] {
  const seen = [it.index]
  for (let i = 0; i < max; i++) {
    const n = it[step]()
    if (n === null) break
    seen.push(n)
  }
  return seen
}

describe('SequentialIterator', () => {
  it('to end → null', () => {
    const it = new SequentialIterator(3, 0)

    expect(drain(it)).toEqual([0, 1, 2])
    expect(it.next()).toBeNull()
    expect(it.index).toBe(2)
  })

  it('previous at first → null', () => {
    const it = new SequentialIterator(3, 1)

    expect(it.previous()).toBe(0)
    expect(it.previous()).toBeNull()
    expect(it.index).toBe(0)
  })
})

describe('ShuffleIterator', () => {
  it.each([1, 2, 10, 100])('visits each once, start first (length %i)', (length) => {
    const start = Math.floor(length / 2)
    const it = new ShuffleIterator(length, start, seeded(length))

    const order = drain(it)

    expect(order[0]).toBe(start)
    expect(order).toHaveLength(length)
    expect(new Set(order).size).toBe(length)
  })

  it('is actually shuffled', () => {
    const order = drain(new ShuffleIterator(20, 0, seeded(7)))

    expect(order).not.toEqual([...Array(20).keys()])
  })

  it('previous walks back through the shuffled order', () => {
    const it = new ShuffleIterator(5, 2, seeded(3))
    const a = it.next()
    const b = it.next()

    expect(it.previous()).toBe(a)
    expect(it.previous()).toBe(2)
    expect(it.previous()).toBeNull()
    expect(it.next()).toBe(a)
    expect(it.next()).toBe(b)
  })
})

describe('repeat', () => {
  it('repeat all wraps (sequential)', () => {
    const it = createIterator(3, 1, { shuffle: false, repeat: 'ALL' })

    expect([it.index, it.next(), it.next(), it.next(), it.next()]).toEqual([1, 2, 0, 1, 2])
  })

  it('repeat all with shuffle: every pass visits each once', () => {
    const it = createIterator(6, 0, { shuffle: true, repeat: 'ALL' }, seeded(11))
    const sequence = [it.index]
    for (let i = 0; i < 17; i++) sequence.push(it.next() as number)

    for (const pass of [sequence.slice(0, 6), sequence.slice(6, 12), sequence.slice(12, 18)]) {
      expect(new Set(pass).size).toBe(6)
    }
  })

  it('repeat one: next returns same, skip moves on', () => {
    const it = createIterator(3, 1, { shuffle: false, repeat: 'ONE' })

    expect(it.next()).toBe(1)
    expect(it.next()).toBe(1)
    expect(it.skip()).toBe(2)
    expect(it.next()).toBe(2)
    expect(it.skip()).toBe(0)
    expect(it.previous()).toBeNull()
  })

  it('single-item list', () => {
    expect(createIterator(1, 0, { shuffle: false, repeat: 'OFF' }).next()).toBeNull()
    expect(createIterator(1, 0, { shuffle: true, repeat: 'OFF' }, seeded(1)).next()).toBeNull()
    expect(createIterator(1, 0, { shuffle: false, repeat: 'ALL' }).next()).toBe(0)
    expect(createIterator(1, 0, { shuffle: true, repeat: 'ALL' }, seeded(1)).next()).toBe(0)
    expect(createIterator(1, 0, { shuffle: false, repeat: 'ONE' }).next()).toBe(0)
  })

  it('classes compose directly', () => {
    const it = new RepeatOneIterator(new RepeatAllIterator((s) => new SequentialIterator(2, s ?? 0), 2, 0))

    expect([it.next(), it.skip(), it.skip()]).toEqual([0, 1, 0])
  })

  describe('upcoming (what the queue panel shows)', () => {
    it('lists the positions skip() will visit, in the same order, without moving', () => {
      for (const it of [
        new SequentialIterator(6, 1),
        new ShuffleIterator(6, 2, seeded(3)),
        createIterator(6, 2, { shuffle: true, repeat: 'ALL' }, seeded(4)),
        createIterator(6, 2, { shuffle: true, repeat: 'ONE' }, seeded(5))
      ]) {
        const shown = it.upcoming()
        const before = it.index
        expect(it.index).toBe(before)
        const visited = shown.map(() => it.skip())
        expect(visited).toEqual(shown)
      }
    })

    it('nothing after the last track', () => {
      expect(new SequentialIterator(3, 2).upcoming()).toEqual([])
    })
  })
})
