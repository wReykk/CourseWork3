import { describe, expect, it, vi } from 'vitest'
import type { PlayableItem } from '@renderer/audio/types'
import { PlaybackQueue } from './PlaybackQueue'
import { seeded } from './random'

function local(title: string): PlayableItem {
  return {
    kind: 'LOCAL',
    track: {
      path: `C:\\m\\${title}.mp3`,
      title,
      artist: 'A',
      album: null,
      durationSec: 1,
      format: 'MP3',
      codec: null,
      bitrateKbps: null,
      sampleRateHz: null
    }
  }
}

const [a, b, c, d] = ['a', 'b', 'c', 'd'].map(local) as [PlayableItem, PlayableItem, PlayableItem, PlayableItem]
const title = (q: PlaybackQueue) => q.current?.item.track.title ?? null

function playOut(q: PlaybackQueue, reason: 'ended' | 'skip' = 'ended'): (string | null)[] {
  const out: (string | null)[] = []
  for (let i = 0; i < 20; i++) {
    const e = q.advance(reason)
    out.push(e?.item.track.title ?? null)
    if (!e) break
  }
  return out
}

describe('PlaybackQueue', () => {
  it('playNext before iterator', () => {
    const q = new PlaybackQueue()
    q.setList([a, b, c], 0)
    const x = local('x')
    const y = local('y')

    q.playNext([x])
    q.addToQueue([y])

    expect(q.upNext.map((e) => e.item.track.title)).toEqual(['x', 'y'])
    expect(playOut(q)).toEqual(['x', 'y', 'b', 'c', null])
  })

  it('playNext goes in front of earlier queued items', () => {
    const q = new PlaybackQueue()
    q.setList([a, b], 0)

    q.addToQueue([local('y')])
    q.playNext([local('x1'), local('x2')])

    expect(playOut(q)).toEqual(['x1', 'x2', 'y', 'b', null])
  })

  it('shuffle toggle keeps current and order resumes', () => {
    const q = new PlaybackQueue(seeded(5))
    q.setList([a, b, c, d], 1)

    q.setShuffle(true)
    expect(title(q)).toBe('b')
    q.setShuffle(false)

    expect(title(q)).toBe('b')
    expect(playOut(q)).toEqual(['c', 'd', null])
  })

  it('shuffle plays every remaining track once', () => {
    const q = new PlaybackQueue(seeded(9))
    q.setList([a, b, c, d], 0)

    q.setShuffle(true)
    const rest = playOut(q)

    expect(rest.at(-1)).toBeNull()
    expect(new Set(rest.slice(0, -1))).toEqual(new Set(['b', 'c', 'd']))
  })

  it('end with repeat OFF → null and current cleared', () => {
    const q = new PlaybackQueue()
    q.setList([a, b], 1)

    expect(q.advance('ended')).toBeNull()
    expect(q.current).toBeNull()
  })

  it('repeat ALL loops, repeat ONE repeats on end but skips on demand', () => {
    const q = new PlaybackQueue()
    q.setList([a, b], 0)
    q.setRepeat('ALL')
    expect(playOut(q).slice(0, 4)).toEqual(['b', 'a', 'b', 'a'])

    q.setRepeat('ONE')
    const now = title(q)
    expect(q.advance('ended')?.item.track.title).toBe(now)
    expect(q.advance('skip')?.item.track.title).not.toBe(now)
  })

  it('back goes to the previous list track, null on the first', () => {
    const q = new PlaybackQueue()
    q.setList([a, b, c], 2)

    expect(q.back()?.item.track.title).toBe('b')
    expect(q.back()?.item.track.title).toBe('a')
    expect(q.back()).toBeNull()
    expect(title(q)).toBe('a')
  })

  it('entries get unique keys even for the same item', () => {
    const q = new PlaybackQueue()
    q.setList([a, a], 0)
    q.addToQueue([a])

    const keys = [...q.list, ...q.upNext].map((e) => e.key)
    expect(new Set(keys).size).toBe(3)
  })

  it('notifies on change', () => {
    const q = new PlaybackQueue()
    const cb = vi.fn()
    q.onChange(cb)

    q.setList([a, b], 0)
    q.advance('skip')
    q.addToQueue([c])

    expect(cb).toHaveBeenCalledTimes(3)
  })

  it('empty list → nothing current', () => {
    const q = new PlaybackQueue()
    q.setList([], 0)

    expect(q.current).toBeNull()
    expect(q.advance('ended')).toBeNull()
  })

  it('upcoming in shuffle: the shuffled order that will actually play', () => {
    const q = new PlaybackQueue(seeded(11))
    q.setList([a, b, c, d], 0)
    q.setShuffle(true)

    const shown = q.upcoming().map((e) => e.item.track.title)

    expect(shown).toHaveLength(3)
    expect(playOut(q, 'skip').slice(0, 3)).toEqual(shown)
  })
})
