import { mkdir, copyFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { durationOf, scanPaths } from './scanner'
import { fixture, tempCopies } from './fixtures'

describe('scanPaths', () => {
  it('reads tags', async () => {
    const { tracks, skipped } = await scanPaths([fixture('sine.mp3')])

    expect(skipped).toEqual([])
    expect(tracks).toHaveLength(1)
    expect(tracks[0]).toMatchObject({
      path: fixture('sine.mp3'),
      title: 'Тестовий трек',
      artist: 'Тест Виконавець',
      durationSec: 2,
      format: 'MP3'
    })
    expect(tracks[0]?.sampleRateHz).toBeGreaterThan(0)
  })

  it('FLAC with an .mp3 name is read as FLAC', async () => {
    const { tracks, skipped } = await scanPaths([fixture('flac_named.mp3')])

    expect(skipped).toEqual([])
    expect(tracks[0]).toMatchObject({ format: 'FLAC', title: 'Тестовий трек', durationSec: 2 })
  })

  it('untagged file is named after the file', async () => {
    const dir = await tempCopies({ 'Моя пісня.wav': 'notags.wav' })

    const { tracks } = await scanPaths([join(dir, 'Моя пісня.wav')])

    expect(tracks[0]).toMatchObject({ title: 'Моя пісня', artist: 'Невідомий виконавець', album: null, format: 'WAV' })
  })

  it('skips garbage and truncated', async () => {
    const dir = await tempCopies({ 'a.mp3': 'sine.mp3', 'garbage.mp3': 'garbage.mp3', 'truncated.flac': 'truncated.flac' })

    const { tracks, skipped } = await scanPaths([dir])

    expect(tracks.map((t) => basename(t.path))).toEqual(['a.mp3'])
    expect(skipped).toEqual(
      expect.arrayContaining([
        { path: join(dir, 'garbage.mp3'), reason: 'UNSUPPORTED' },
        { path: join(dir, 'truncated.flac'), reason: 'UNREADABLE' }
      ])
    )
    expect(skipped).toHaveLength(2)
  })

  it('recursive', async () => {
    const dir = await tempCopies({ 'top.ogg': 'sine.ogg' })
    await mkdir(join(dir, 'Альбом', 'CD1'), { recursive: true })
    await copyFile(fixture('sine.opus'), join(dir, 'Альбом', 'CD1', 'deep.opus'))

    const { tracks } = await scanPaths([dir])

    expect(tracks.map((t) => t.format).sort()).toEqual(['OGG', 'OPUS'])
  })

  it('missing path is unreadable', async () => {
    const { skipped } = await scanPaths([join(fixture(''), 'нема.mp3')])

    expect(skipped).toEqual([{ path: join(fixture(''), 'нема.mp3'), reason: 'UNREADABLE' }])
  })

describe('durationOf', () => {
  it('takes the duration the parser found', () => {
    expect(durationOf('MP3', { duration: 183.4, bitrate: 320000 }, 7_000_000)).toBe(183.4)
  })

  it('an MP3 whose frames the parser gave up on: audio bytes / bitrate', () => {
    // 320 kbit/s = 40 000 bytes per second
    expect(durationOf('MP3', { duration: 0, bitrate: 320000 }, 9_501_604)).toBeCloseTo(237.54, 2)
  })

  it('no estimate without a bitrate, or for formats whose bitrate says nothing about length', () => {
    expect(durationOf('MP3', { duration: 0, bitrate: undefined }, 1000)).toBeUndefined()
    expect(durationOf('FLAC', { duration: undefined, bitrate: 900000 }, 1000)).toBeUndefined()
  })
})
})
