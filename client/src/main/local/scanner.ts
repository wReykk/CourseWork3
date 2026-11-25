import { createReadStream } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { basename, extname, join } from 'node:path'
import { parseStream } from 'music-metadata'
import type { LocalTrack, ScanResult } from '@shared/types'
import { MIME, detectFileFormat } from './formatDetector'

export const UNKNOWN_ARTIST = 'Невідомий виконавець'

/**
 * Bits per second below any real codec (Opus starts near 6 kbit/s). A file this small for its declared
 * duration has a header but no audio: e.g. a FLAC cut right after STREAMINFO still reports the full length.
 */
const MIN_REAL_BITRATE = 4000

/**
 * Turns files and folders (recursively) into playable tracks. A file whose content is not a supported format
 * is UNSUPPORTED; one that is but cannot be read or decoded (truncated, no duration) is UNREADABLE.
 */
export async function scanPaths(paths: string[]): Promise<ScanResult> {
  const result: ScanResult = { tracks: [], skipped: [] }
  for (const path of paths) {
    await visit(path, result)
  }
  return result
}

async function visit(path: string, result: ScanResult): Promise<void> {
  let info
  try {
    info = await stat(path)
  } catch {
    result.skipped.push({ path, reason: 'UNREADABLE' })
    return
  }
  if (info.isDirectory()) {
    const entries = await readdir(path)
    for (const name of entries.sort((a, b) => a.localeCompare(b))) {
      await visit(join(path, name), result)
    }
    return
  }
  const track = await readTrack(path, result)
  if (track) {
    result.tracks.push(track)
  }
}

async function readTrack(path: string, result: ScanResult): Promise<LocalTrack | null> {
  let format
  try {
    format = await detectFileFormat(path)
  } catch {
    result.skipped.push({ path, reason: 'UNREADABLE' })
    return null
  }
  if (!format) {
    result.skipped.push({ path, reason: 'UNSUPPORTED' })
    return null
  }
  try {
    // The parser is chosen by the detected format, not by the extension: a FLAC named .mp3 is still FLAC.
    const size = (await stat(path)).size
    const stream = createReadStream(path)
    let meta
    try {
      meta = await parseStream(stream, { mimeType: MIME[format], size }, { duration: true })
    } finally {
      stream.destroy()
    }
    const duration = meta.format.duration
    if (!duration || !Number.isFinite(duration)) {
      throw new Error('no duration')
    }
    if (size * 8 < duration * MIN_REAL_BITRATE) {
      throw new Error('header promises more audio than the file holds (truncated)')
    }
    const { common } = meta
    return {
      path,
      title: common.title?.trim() || basename(path, extname(path)),
      artist: common.artists?.join(', ') || common.artist?.trim() || UNKNOWN_ARTIST,
      album: common.album?.trim() || null,
      durationSec: Math.round(duration),
      format,
      codec: meta.format.codec ?? null,
      bitrateKbps: meta.format.bitrate ? Math.round(meta.format.bitrate / 1000) : null,
      sampleRateHz: meta.format.sampleRate ?? null
    }
  } catch {
    result.skipped.push({ path, reason: 'UNREADABLE' })
    return null
  }
}
