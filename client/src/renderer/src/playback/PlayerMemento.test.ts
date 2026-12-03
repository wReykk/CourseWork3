import { describe, expect, it } from 'vitest'
import type { QueueItemDto } from '@renderer/api/types'
import type { PlayableItem } from '@renderer/audio/types'
import { PlaybackQueue } from './PlaybackQueue'
import { PlayerController } from './PlayerController'
import { fromSnapshot, toSnapshot } from './PlayerMemento'
import { FakeFacade, catalogItem, localItem } from './testing'

function controller() {
  const facade = new FakeFacade()
  const queue = new PlaybackQueue()
  const c = new PlayerController({ facade, queue, recordListen: async () => {}, notify: () => {} })
  return { facade, queue, c }
}

const cat = catalogItem('a')
const loc = localItem('Пісня')
const other = catalogItem('b')

/** Resolves items the way the app does: by id or path, null when it no longer exists. */
function resolver(known: PlayableItem[]) {
  return async (dto: QueueItemDto): Promise<PlayableItem | null> =>
    known.find((i) => (i.kind === 'CATALOG' ? i.track.id === dto.trackId : i.track.path === dto.localPath)) ?? null
}

describe('PlayerMemento', () => {
  it('roundtrip', async () => {
    const before = controller()
    await before.c.playList([cat, loc, other], 1)
    before.facade.position = 73.5
    before.c.setVolume(0.4)
    before.c.toggleShuffle()
    before.c.cycleRepeat()

    const snapshot = toSnapshot(before.c.createMemento(), null, '2026-12-01T10:00:00Z')
    expect(snapshot).toMatchObject({
      currentItem: { kind: 'LOCAL', localPath: loc.kind === 'LOCAL' ? loc.track.path : '', title: 'Пісня' },
      positionSec: 73.5,
      volume: 0.4,
      shuffle: true,
      repeatMode: 'ALL',
      queue: [
        { kind: 'CATALOG', trackId: 'a', title: 'Трек a' },
        { kind: 'LOCAL', title: 'Пісня' },
        { kind: 'CATALOG', trackId: 'b' }
      ],
      updatedAt: '2026-12-01T10:00:00Z'
    })

    const after = controller()
    await after.c.restore(fromSnapshot(JSON.parse(JSON.stringify(snapshot))), resolver([cat, loc, other]))

    expect(after.c.state).toMatchObject({ playing: false, volume: 0.4, shuffle: true, repeat: 'ALL' })
    expect(after.c.state.current?.item).toBe(loc)
    expect(after.queue.list.map((e) => e.item)).toEqual([cat, loc, other])
    expect(after.facade.loads).toEqual([{ item: loc, at: 73.5 }])
  })

  it('missing items skipped', async () => {
    const before = controller()
    await before.c.playList([cat, loc, other], 2)
    before.facade.position = 10
    const memento = fromSnapshot(toSnapshot(before.c.createMemento(), null, '2026-12-01T10:00:00Z'))

    const after = controller()
    await after.c.restore(memento, resolver([cat, other]))

    expect(after.queue.list.map((e) => e.item)).toEqual([cat, other])
    expect(after.c.state.current?.item).toBe(other)
    expect(after.facade.loads).toEqual([{ item: other, at: 10 }])
  })

  it('current item gone → first remaining track from the start', async () => {
    const before = controller()
    await before.c.playList([cat, loc], 1)
    before.facade.position = 30
    const memento = fromSnapshot(toSnapshot(before.c.createMemento(), null, 'x'))

    const after = controller()
    await after.c.restore(memento, resolver([cat]))

    expect(after.c.state.current?.item).toBe(cat)
    expect(after.facade.loads).toEqual([{ item: cat, at: 0 }])
  })

  it('tracks queued with "play next" / "add to queue" are saved and come back in order', async () => {
    const queued = catalogItem('q')
    const before = controller()
    await before.c.playList([cat, other], 0)
    before.queue.addToQueue([loc, queued])

    const snapshot = toSnapshot(before.c.createMemento(), null, 'x')
    expect(snapshot.upNext).toEqual([
      expect.objectContaining({ kind: 'LOCAL', title: 'Пісня' }),
      expect.objectContaining({ kind: 'CATALOG', trackId: 'q' })
    ])

    const after = controller()
    await after.c.restore(fromSnapshot(JSON.parse(JSON.stringify(snapshot))), resolver([cat, other, queued]))

    expect(after.queue.list.map((e) => e.item)).toEqual([cat, other])
    expect(after.queue.upNext.map((e) => e.item)).toEqual([queued])
  })

  it('a snapshot saved before upNext existed restores with an empty up-next queue', async () => {
    const memento = fromSnapshot({
      currentItem: null,
      positionSec: 0,
      volume: 1,
      shuffle: false,
      repeatMode: 'OFF',
      queue: [{ kind: 'CATALOG', trackId: 'a', localPath: null, title: 'Трек a' }],
      eq: null,
      updatedAt: 'x'
    } as unknown as Parameters<typeof fromSnapshot>[0])

    const after = controller()
    await after.c.restore(memento, resolver([cat]))

    expect(after.queue.upNext).toEqual([])
    expect(after.c.state.current?.item).toBe(cat)
  })

  it('empty player → empty snapshot, restore does nothing', async () => {
    const before = controller()
    const snapshot = toSnapshot(before.c.createMemento(), null, 'x')
    expect(snapshot).toMatchObject({ currentItem: null, queue: [], positionSec: 0 })

    const after = controller()
    await after.c.restore(fromSnapshot(snapshot), resolver([]))
    expect(after.facade.loads).toEqual([])
    expect(after.c.state.current).toBeNull()
  })
})
