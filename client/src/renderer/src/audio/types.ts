import type { TrackDto } from '@renderer/api/types'
import type { LocalTrack } from '@shared/types'

/** Anything the player can play: a catalog track (streamed) or a file on this computer. */
export type PlayableItem = { kind: 'CATALOG'; track: TrackDto } | { kind: 'LOCAL'; track: LocalTrack }

export const EQ_FREQUENCIES = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000] as const
export const EQ_MIN_DB = -12
export const EQ_MAX_DB = 12

export interface EqSettings {
  enabled: boolean
  preampDb: number
  bandGains: number[]
}

export function clampDb(db: number): number {
  return Math.min(EQ_MAX_DB, Math.max(EQ_MIN_DB, Number.isFinite(db) ? db : 0))
}

export function itemTitle(item: PlayableItem): string {
  return item.track.title
}

export function itemArtist(item: PlayableItem): string {
  return item.kind === 'CATALOG' ? item.track.artists.map((a) => a.name).join(', ') : item.track.artist
}
