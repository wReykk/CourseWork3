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

/** What the user changed of a local track inside Resonance; the file itself is never rewritten. */
export interface LocalTrackEdit {
  title: string
  artist: string
  album: string | null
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

/** Everything the player can be told to do — from a button, a hotkey or a media key. */
export type PlayerCommandId =
  | 'playPause'
  | 'stop'
  | 'next'
  | 'previous'
  | 'seekForward'
  | 'seekBackward'
  | 'volumeUp'
  | 'volumeDown'
  | 'toggleShuffle'
  | 'cycleRepeat'

/** Keyboard media keys (Electron accelerator names) and the player command each one triggers. */
export const MEDIA_KEY_COMMANDS = {
  MediaPlayPause: 'playPause',
  MediaNextTrack: 'next',
  MediaPreviousTrack: 'previous',
  MediaStop: 'stop'
} as const satisfies Record<string, PlayerCommandId>
