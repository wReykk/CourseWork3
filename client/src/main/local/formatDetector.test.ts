import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { detectFormat, detectFileFormat } from './formatDetector'
import { fixture, tempCopies } from './fixtures'

async function header(name: string): Promise<Uint8Array> {
  return (await readFile(fixture(name))).subarray(0, 64)
}

describe('detectFormat', () => {
  it.each([
    ['sine.mp3', 'MP3'],
    ['sine.flac', 'FLAC'],
    ['sine.wav', 'WAV'],
    ['notags.wav', 'WAV'],
    ['sine.ogg', 'OGG'],
    ['sine.opus', 'OPUS'],
    ['sine.m4a', 'AAC']
  ])('%s → %s', async (name, format) => {
    expect(detectFormat(await header(name))).toBe(format)
  })

  it('garbage is not audio', async () => {
    expect(detectFormat(await header('garbage.mp3'))).toBeNull()
  })

  it('FLAC renamed to .mp3 is still FLAC', async () => {
    const dir = await tempCopies({ 'song.mp3': 'sine.flac' })

    await expect(detectFileFormat(join(dir, 'song.mp3'))).resolves.toBe('FLAC')
  })

  it('too short header', () => {
    expect(detectFormat(new Uint8Array([0x49, 0x44, 0x33, 0x04, 0x00]))).toBeNull()
  })

  it('bare MP3 frame and ADTS', () => {
    const frame = new Uint8Array(12)
    frame.set([0xff, 0xfb, 0x90, 0x64])
    expect(detectFormat(frame)).toBe('MP3')
    const adts = new Uint8Array(12)
    adts.set([0xff, 0xf1, 0x50, 0x80])
    expect(detectFormat(adts)).toBe('AAC')
  })
})
