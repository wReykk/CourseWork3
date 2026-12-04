import type { ItemSource } from '@renderer/playlists/itemSource'

/**
 * Drag-and-drop type of tracks dropped onto a playlist in the sidebar: a JSON array of item sources (catalog
 * tracks and local files).
 */
export const TRACKS_DRAG_TYPE = 'application/x-resonance-tracks'

export function setDraggedTracks(dataTransfer: DataTransfer, sources: ItemSource[]): void {
  dataTransfer.setData(TRACKS_DRAG_TYPE, JSON.stringify(sources))
}

/** Whether the drag carries tracks (data itself is readable only on drop). */
export function carriesTracks(dataTransfer: DataTransfer): boolean {
  return Array.from(dataTransfer.types).includes(TRACKS_DRAG_TYPE)
}

/** Sources of a drop, or an empty list when it carries something else. */
export function droppedTracks(dataTransfer: DataTransfer): ItemSource[] {
  try {
    const data: unknown = JSON.parse(dataTransfer.getData(TRACKS_DRAG_TYPE) || '[]')
    return Array.isArray(data) ? data.filter(isSource) : []
  } catch {
    return []
  }
}

function isSource(value: unknown): value is ItemSource {
  if (value === null || typeof value !== 'object') return false
  const v = value as Record<string, unknown>
  if (typeof v['trackId'] === 'string') return true
  const local = v['local'] as Record<string, unknown> | undefined
  return typeof local?.['path'] === 'string' && typeof local['title'] === 'string'
}
