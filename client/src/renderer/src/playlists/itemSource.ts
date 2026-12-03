import type { ItemOperation, LocalItemDto, PlaylistItemDto } from '@renderer/api/types'
import type { PlayableItem } from '@renderer/audio/types'

/**
 * What a playlist item points to: a catalog track or a file of the owner's computer. Commands and mementos keep
 * sources instead of item ids (the server gives an item a new id each time it is added back).
 */
export type ItemSource = { trackId: string } | { local: LocalItemDto }

/** A plain string is a catalog track id. */
export function toSource(s: ItemSource | string): ItemSource {
  return typeof s === 'string' ? { trackId: s } : s
}

export function sourceOf(item: PlaylistItemDto): ItemSource {
  return item.local ? { local: item.local } : { trackId: item.track?.id ?? '' }
}

/** Equal for the same catalog track or the same file path: used to find duplicates and compare snapshots. */
export function sourceKey(s: ItemSource): string {
  return 'trackId' in s ? `track:${s.trackId}` : `local:${s.local.path}`
}

export function addOperation(s: ItemSource, position?: number): ItemOperation {
  const op: ItemOperation = 'trackId' in s ? { type: 'ADD', trackId: s.trackId } : { type: 'ADD', local: s.local }
  return position === undefined ? op : { ...op, position }
}

export function itemTitle(item: PlaylistItemDto): string {
  return item.local?.title ?? item.track?.title ?? ''
}

/** The source of something the player can play: a catalog track or a local file with its current tags. */
export function sourceOfPlayable(item: PlayableItem): ItemSource {
  if (item.kind === 'CATALOG') return { trackId: item.track.id }
  const { path, title, artist, durationSec, format } = item.track
  return { local: { path, title, artist, durationSec, format } }
}
