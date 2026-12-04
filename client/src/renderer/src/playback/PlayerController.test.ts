import { describe, expect, it, vi } from 'vitest'
import { uk } from '@renderer/ui/strings'
import { PlaybackQueue } from './PlaybackQueue'
import { PlayerController } from './PlayerController'
import { FakeFacade, catalogItem, flush, localItem } from './testing'

function setup(recordListen = vi.fn(async (_id: string, _sec: number) => {}), serverUp = true) {
  const facade = new FakeFacade()
  const queue = new PlaybackQueue()
  const notify = vi.fn()
  const serverReachable = vi.fn(async () => serverUp)
  const controller = new PlayerController({ facade, queue, recordListen, notify, serverReachable })
  return { facade, queue, notify, recordListen, controller, serverReachable }
}

const a = catalogItem('a')
const b = catalogItem('b')
const c = catalogItem('c')

describe('PlayerController', () => {
  it('playList loads and plays the chosen track', async () => {
    const { facade, controller } = setup()

    await controller.playList([a, b, c], 1)

    expect(facade.loads.map((l) => l.item)).toEqual([b])
    expect(controller.state).toMatchObject({ playing: true, current: { item: b } })
  })

  it('previous restarts after 3s', async () => {
    const { facade, controller } = setup()
    await controller.playList([a, b], 1)
    facade.position = 3.5

    await controller.previous()

    expect(facade.seeks).toEqual([0])
    expect(facade.loads).toHaveLength(1)
  })

  it('previous goes back before 3s', async () => {
    const { facade, controller } = setup()
    await controller.playList([a, b], 1)
    facade.position = 2

    await controller.previous()

    expect(facade.loads.map((l) => l.item)).toEqual([b, a])
  })

  it('previous on the first track restarts it', async () => {
    const { facade, controller } = setup()
    await controller.playList([a, b], 0)
    facade.position = 1

    await controller.previous()

    expect(facade.seeks).toEqual([0])
    expect(controller.state.current?.item).toBe(a)
  })

  it('records listen on track change', async () => {
    const { facade, controller, recordListen } = setup()
    await controller.playList([a, localItem('l'), c], 0)
    facade.position = 41.6

    await controller.next()
    expect(recordListen).toHaveBeenCalledWith('a', 42)

    facade.position = 100
    await controller.next()
    expect(recordListen).toHaveBeenCalledTimes(1)
  })

  it('a failing recordListen does not stop the player', async () => {
    const recordListen = vi.fn(async () => {
      throw new Error('offline')
    })
    const { facade, controller } = setup(recordListen)
    await controller.playList([a, b], 0)
    facade.position = 50

    await controller.next()
    await flush()

    expect(controller.state.current?.item).toBe(b)
    expect(controller.state.playing).toBe(true)
  })

  it('unsupported skips to next with message', async () => {
    const { facade, controller, notify } = setup()
    await controller.playList([a, b], 0)

    facade.fire('error', { kind: 'unsupported' })
    await flush()

    expect(notify).toHaveBeenCalledWith(uk.unsupportedFormat)
    expect(controller.state.current?.item).toBe(b)
  })

  it('a track that cannot be loaded is skipped too', async () => {
    const { facade, controller, notify } = setup()
    facade.failLoad = new Error('NO_AUDIO')

    await controller.playList([a, b], 0)
    facade.failLoad = null
    await flush()

    expect(notify).toHaveBeenCalledWith(uk.unsupportedFormat)
  })

  it('server stopped: one connection message, playback stops, no skipping through the list', async () => {
    const { facade, controller, queue, notify } = setup(undefined, false)
    ;[a, b, c].forEach((i) => facade.unplayable.add(i))

    await controller.playList([a, b, c], 0)
    await flush()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(uk.connectionLost)
    expect(queue.current?.item).toBe(a)
    expect(facade.loads).toHaveLength(1)
    expect(facade.playing).toBe(false)
  })

  it('a broken file while the server is up: one message per track, then the next one plays', async () => {
    const { facade, controller, notify } = setup()
    facade.unplayable.add(a)

    await controller.playList([a, b], 0)
    await flush()

    expect(notify).toHaveBeenCalledTimes(1)
    expect(notify).toHaveBeenCalledWith(uk.unsupportedFormat)
    expect(controller.state.current?.item).toBe(b)
  })

  it('a local file that cannot be played is skipped without asking the server', async () => {
    const { facade, controller, notify, serverReachable } = setup(undefined, false)
    const local = localItem('Пісня')
    facade.unplayable.add(local)

    await controller.playList([local, a], 0)
    await flush()

    expect(serverReachable).not.toHaveBeenCalled()
    expect(notify).toHaveBeenCalledWith(uk.unsupportedFormat)
    expect(controller.state.current?.item).toBe(a)
  })

  it('network error pauses with message', async () => {
    const { facade, controller, notify } = setup()
    await controller.playList([a, b], 0)
    facade.playing = false

    facade.fire('error', { kind: 'network' })

    expect(notify).toHaveBeenCalledWith(uk.connectionLost)
    expect(controller.state.current?.item).toBe(a)
    expect(controller.state.playing).toBe(false)
  })

  it('ended advances via queue; end of queue with repeat OFF stops', async () => {
    const { facade, controller, recordListen } = setup()
    await controller.playList([a, b], 0)

    facade.position = 200
    facade.fire('ended', undefined)
    await flush()
    expect(controller.state.current?.item).toBe(b)
    expect(recordListen).toHaveBeenLastCalledWith('a', 200)

    facade.position = 200
    facade.fire('ended', undefined)
    await flush()
    expect(controller.state.current).toBeNull()
    expect(facade.stops).toBe(1)
  })

  it('a local track renamed in the library shows the new name in the player and the queue, without a reload', async () => {
    const { controller, queue, facade } = setup()
    const song = localItem('Пісня')
    const later = localItem('Потім')
    await controller.playList([song, a], 0)
    queue.addToQueue([later])
    const loadsBefore = facade.loads.length

    controller.updateLocalTracks((path) =>
      song.kind === 'LOCAL' && path === song.track.path ? { ...song.track, title: 'Нова назва' } : undefined
    )

    expect(controller.state.current?.item.track.title).toBe('Нова назва')
    expect(queue.list.map((e) => e.item.track.title)).toEqual(['Нова назва', 'Трек a'])
    expect(queue.upNext.map((e) => e.item.track.title)).toEqual(['Потім'])
    expect(facade.loads).toHaveLength(loadsBefore)
  })

  it('starting another track while the first still buffers is not an error: the new one plays', async () => {
    const { controller, facade, queue, notify } = setup()
    facade.slowPlay = true

    const first = controller.playList([a, b, c], 0)
    await flush()
    const second = controller.playList([a, b, c], 2)
    await flush()
    facade.finishPlay()
    await Promise.all([first, second])

    expect(notify).not.toHaveBeenCalled()
    expect(queue.current?.item).toBe(c)
    expect(facade.current).toBe(c)
  })

  it('pausing a track that still buffers is not an error and keeps the track', async () => {
    const { controller, facade, queue, notify } = setup()
    facade.slowPlay = true

    const started = controller.playList([a, b], 0)
    await flush()
    await controller.playPause()
    await started

    expect(notify).not.toHaveBeenCalled()
    expect(queue.current?.item).toBe(a)
    expect(facade.playing).toBe(false)
  })

  it('playPause, seek, volume, shuffle and repeat', async () => {
    const { facade, controller } = setup()
    await controller.playList([a, b], 0)

    await controller.playPause()
    expect(facade.playing).toBe(false)
    await controller.playPause()
    expect(facade.playing).toBe(true)

    controller.seek(30)
    controller.setVolume(0.25)
    controller.toggleShuffle()
    expect(controller.state).toMatchObject({ volume: 0.25, shuffle: true, repeat: 'OFF' })

    controller.cycleRepeat()
    expect(controller.state.repeat).toBe('ALL')
    controller.cycleRepeat()
    expect(controller.state.repeat).toBe('ONE')
    controller.cycleRepeat()
    expect(controller.state.repeat).toBe('OFF')
    expect(facade.seeks).toContain(30)
  })

  it('stop rewinds and pauses', async () => {
    const { facade, controller } = setup()
    await controller.playList([a], 0)
    facade.position = 80

    controller.stop()

    expect(facade.playing).toBe(false)
    expect(facade.position).toBe(0)
    expect(controller.state.current?.item).toBe(a)
  })

  it('notifies subscribers', async () => {
    const { facade, controller } = setup()
    const cb = vi.fn()
    controller.onChange(cb)

    await controller.playList([a], 0)
    facade.fire('timeupdate', undefined)

    expect(cb).toHaveBeenCalled()
    expect(controller.state.durationSec).toBe(200)
  })
})
