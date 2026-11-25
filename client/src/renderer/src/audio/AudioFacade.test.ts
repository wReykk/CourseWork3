import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { TrackDto } from '@renderer/api/types'
import { AudioFacade } from './AudioFacade'
import type { PlayableItem } from './types'
import {
  FakeAudioContext,
  FakeAudioElement,
  MEDIA_ERR_DECODE,
  MEDIA_ERR_NETWORK,
  MEDIA_ERR_SRC_NOT_SUPPORTED
} from './testing'

const track: TrackDto = {
  id: 't1',
  title: 'Пісня',
  artists: [],
  album: null,
  trackNumber: null,
  durationSec: 120,
  genres: [],
  files: [{ id: 'f1', format: 'MP3', codec: null, bitrateKbps: null, sampleRateHz: null, sizeBytes: 1 }],
  liked: false
}
const item: PlayableItem = { kind: 'CATALOG', track }

function setup() {
  const audio = new FakeAudioElement()
  const contexts: FakeAudioContext[] = []
  let urlCount = 0
  let clock = 1000
  const facade = new AudioFacade({
    audio: audio as unknown as HTMLAudioElement,
    createContext: () => {
      const ctx = new FakeAudioContext()
      contexts.push(ctx)
      return ctx as unknown as AudioContext
    },
    resolveSource: async () => `http://srv/api/stream/f1?token=t${++urlCount}`,
    now: () => clock
  })
  return { audio, contexts, facade, advanceClock: (ms: number) => (clock += ms) }
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('AudioFacade', () => {
  it('network retry backoff', async () => {
    const { audio, facade } = setup()
    const errors: unknown[] = []
    facade.on('error', (e) => errors.push(e))
    await facade.load(item)
    await facade.play()
    audio.currentTime = 42
    const srcs = [audio.src]

    for (const delay of [1000, 2000, 4000]) {
      audio.failWith(MEDIA_ERR_NETWORK)
      await vi.advanceTimersByTimeAsync(delay - 1)
      expect(audio.src).toBe(srcs[srcs.length - 1])
      await vi.advanceTimersByTimeAsync(1)
      expect(audio.src).not.toBe(srcs[srcs.length - 1])
      expect(audio.currentTime).toBe(42)
      srcs.push(audio.src)
    }
    expect(new Set(srcs).size).toBe(4)
    expect(errors).toEqual([])

    audio.failWith(MEDIA_ERR_NETWORK)
    await vi.advanceTimersByTimeAsync(10_000)

    expect(errors).toEqual([{ kind: 'network' }])
    expect(audio.paused).toBe(true)
    expect(audio.src).toBe(srcs[3])
  })

  it('stall longer than 10 s counts as a network error', async () => {
    const { audio, facade } = setup()
    await facade.load(item)
    await facade.play()
    const first = audio.src

    audio.fire('stalled')
    await vi.advanceTimersByTimeAsync(10_000 + 1000)

    expect(audio.src).not.toBe(first)
  })

  it('recovered playback resets the retry budget', async () => {
    const { audio, facade } = setup()
    const errors: unknown[] = []
    facade.on('error', (e) => errors.push(e))
    await facade.load(item)
    await facade.play()

    for (let round = 0; round < 2; round++) {
      for (const delay of [1000, 2000, 4000]) {
        audio.failWith(MEDIA_ERR_NETWORK)
        await vi.advanceTimersByTimeAsync(delay)
      }
      audio.fire('playing')
    }

    expect(errors).toEqual([])
  })

  it.each([MEDIA_ERR_SRC_NOT_SUPPORTED, MEDIA_ERR_DECODE])('unsupported (code %i) → no retry', async (code) => {
    const { audio, facade } = setup()
    const errors: unknown[] = []
    facade.on('error', (e) => errors.push(e))
    await facade.load(item)
    const src = audio.src

    audio.failWith(code)
    await vi.advanceTimersByTimeAsync(10_000)

    expect(errors).toEqual([{ kind: 'unsupported' }])
    expect(audio.src).toBe(src)
  })

  it('volume clamped', async () => {
    const { contexts, facade } = setup()
    await facade.load(item)
    await facade.play()

    facade.setVolume(1.7)
    expect(contexts[0]?.gains.at(-1)?.gain.lastTarget).toBe(1)
    facade.setVolume(-1)
    expect(contexts[0]?.gains.at(-1)?.gain.lastTarget).toBe(0)
    expect(facade.volume).toBe(0)
  })

  it('context created lazily on first play', async () => {
    const { audio, contexts, facade } = setup()
    facade.setVolume(0.3)
    facade.setEqualizer({ enabled: true, preampDb: 0, bandGains: [5, 0, 0, 0, 0, 0, 0, 0, 0, 0] })
    await facade.load(item)
    expect(contexts).toHaveLength(0)

    await facade.play()
    await facade.play()

    expect(contexts).toHaveLength(1)
    expect(contexts[0]?.sources).toEqual([audio])
    expect(contexts[0]?.state).toBe('running')
    expect(contexts[0]?.gains.at(-1)?.gain.lastTarget).toBe(0.3)
    expect(contexts[0]?.filters[0]?.gain.lastTarget).toBe(5)
    expect(audio.crossOrigin).toBe('anonymous')
  })

  it('playing reports startupMs', async () => {
    const { audio, facade, advanceClock } = setup()
    const playing: unknown[] = []
    facade.on('playing', (e) => playing.push(e))
    await facade.load(item)

    await facade.play()
    advanceClock(180)
    audio.fire('playing')
    audio.fire('playing')

    expect(playing).toEqual([{ startupMs: 180 }, { startupMs: null }])
  })

  it('load starts at the given position', async () => {
    const { audio, facade } = setup()

    await facade.load(item, 73.5)

    expect(audio.currentTime).toBe(73.5)
    expect(audio.paused).toBe(true)
  })

  it('ended and timeupdate are forwarded', async () => {
    const { audio, facade } = setup()
    const seen: string[] = []
    facade.on('ended', () => seen.push('ended'))
    facade.on('timeupdate', () => seen.push('time'))
    await facade.load(item)

    audio.fire('timeupdate')
    audio.fire('ended')

    expect(seen).toEqual(['time', 'ended'])
  })
})
