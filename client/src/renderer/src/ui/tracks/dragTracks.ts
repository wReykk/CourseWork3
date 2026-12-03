/** Drag-and-drop type of catalog tracks (a JSON array of track ids), dropped onto a playlist in the sidebar. */
export const TRACKS_DRAG_TYPE = 'application/x-resonance-tracks'

export function setDraggedTracks(dataTransfer: DataTransfer, trackIds: string[]): void {
  dataTransfer.setData(TRACKS_DRAG_TYPE, JSON.stringify(trackIds))
}

/** Whether the drag carries tracks (data itself is readable only on drop). */
export function carriesTracks(dataTransfer: DataTransfer): boolean {
  return Array.from(dataTransfer.types).includes(TRACKS_DRAG_TYPE)
}

/** Track ids of a drop, or an empty list when it carries something else. */
export function droppedTracks(dataTransfer: DataTransfer): string[] {
  try {
    const ids: unknown = JSON.parse(dataTransfer.getData(TRACKS_DRAG_TYPE) || '[]')
    return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}
