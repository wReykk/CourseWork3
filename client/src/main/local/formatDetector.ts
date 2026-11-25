import { open } from 'node:fs/promises'
import type { AudioFormat } from '@shared/types'

const HEADER_SIZE = 64
const MIN_SIZE = 12

/**
 * Format by content, not by extension (ФВ-11) — the same signatures as the server's AudioFormatDetector:
 * ID3, fLaC, RIFF…WAVE, OggS + vorbis/OpusHead, ftyp (MP4/M4A), ADTS, bare MP3 frame sync.
 */
export function detectFormat(header: Uint8Array): AudioFormat | null {
  if (header.length < MIN_SIZE) {
    return null
  }
  const ascii = (from: number, length: number) => String.fromCharCode(...header.subarray(from, from + length))
  if (ascii(0, 3) === 'ID3') return 'MP3'
  if (ascii(0, 4) === 'fLaC') return 'FLAC'
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WAVE') return 'WAV'
  if (ascii(0, 4) === 'OggS') {
    const text = ascii(0, header.length)
    if (text.includes('\u0001vorbis')) return 'OGG'
    if (text.includes('OpusHead')) return 'OPUS'
    return null
  }
  if (ascii(4, 4) === 'ftyp') return 'AAC'
  const b0 = header[0] ?? 0
  const b1 = header[1] ?? 0
  if (b0 === 0xff && (b1 === 0xf1 || b1 === 0xf9)) return 'AAC'
  if (b0 === 0xff && (b1 & 0xe0) === 0xe0 && ((b1 >> 1) & 0x03) !== 0) return 'MP3'
  return null
}

/** Reads the first bytes of the file; throws if it cannot be opened. */
export async function readHeader(path: string): Promise<Uint8Array> {
  const handle = await open(path, 'r')
  try {
    const buffer = new Uint8Array(HEADER_SIZE)
    const { bytesRead } = await handle.read(buffer, 0, HEADER_SIZE, 0)
    return buffer.subarray(0, bytesRead)
  } finally {
    await handle.close()
  }
}

export async function detectFileFormat(path: string): Promise<AudioFormat | null> {
  return detectFormat(await readHeader(path))
}

export const MIME: Record<AudioFormat, string> = {
  MP3: 'audio/mpeg',
  FLAC: 'audio/flac',
  WAV: 'audio/wav',
  OGG: 'audio/ogg',
  OPUS: 'audio/ogg',
  AAC: 'audio/mp4'
}
