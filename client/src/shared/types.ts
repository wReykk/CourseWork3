/** Local-file types shared by main, preload and renderer. */
import type { AudioFormat } from './dto'

export type { AudioFormat }

export interface LocalTrack {
  path: string
  title: string
  artist: string
  album: string | null
  durationSec: number
  format: AudioFormat
  codec: string | null
  bitrateKbps: number | null
  sampleRateHz: number | null
}

export interface SkippedFile {
  path: string
  /** UNSUPPORTED: not audio of a known format; UNREADABLE: could not be read or decoded. */
  reason: 'UNSUPPORTED' | 'UNREADABLE'
}

export interface ScanResult {
  tracks: LocalTrack[]
  skipped: SkippedFile[]
}
