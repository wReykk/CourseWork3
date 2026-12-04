import type { EqStateDto, PlayerStateDto, QueueItemDto, RepeatMode } from '@renderer/api/types'
import type { PlayableItem } from '@renderer/audio/types'

/** The player state as the server and state.json store it (ФВ-29). */
export type PlayerSnapshot = PlayerStateDto

interface MementoState {
  items: QueueItemDto[]
  /** "Відтворити наступним" / "Додати в чергу", in play order. */
  upNext: QueueItemDto[]
  currentIndex: number
  positionSec: number
  volume: number
  shuffle: boolean
  repeat: RepeatMode
}

/**
 * A snapshot of the player (Memento pattern). Outside `playback/` it is an opaque token: the app can keep it,
 * save it and hand it back to `PlayerController.restore`, but not look inside or change it. Only the
 * controller (which creates it) and the sync (which turns it into the stored format) read it.
 */
export class PlayerMemento {
  private constructor(private readonly state: Readonly<MementoState>) {}

  /** @internal for PlayerController */
  static capture(state: MementoState): PlayerMemento {
    return new PlayerMemento({
      ...state,
      items: state.items.map((i) => ({ ...i })),
      upNext: state.upNext.map((i) => ({ ...i }))
    })
  }

  /** @internal for PlayerController and this module */
  static read(m: PlayerMemento): Readonly<MementoState> {
    return m.state
  }
}

export function toQueueItem(item: PlayableItem): QueueItemDto {
  return item.kind === 'CATALOG'
    ? { kind: 'CATALOG', trackId: item.track.id, localPath: null, title: item.track.title }
    : { kind: 'LOCAL', trackId: null, localPath: item.track.path, title: item.track.title }
}

export function sameQueueItem(a: QueueItemDto, b: QueueItemDto): boolean {
  return a.kind === b.kind && (a.kind === 'CATALOG' ? a.trackId === b.trackId : a.localPath === b.localPath)
}

export function toSnapshot(m: PlayerMemento, eq: EqStateDto | null, updatedAt: string): PlayerSnapshot {
  const s = PlayerMemento.read(m)
  return {
    currentItem: s.items[s.currentIndex] ?? null,
    positionSec: s.positionSec,
    volume: s.volume,
    shuffle: s.shuffle,
    repeatMode: s.repeat,
    queue: s.items,
    upNext: s.upNext,
    eq,
    updatedAt
  }
}

export function fromSnapshot(s: PlayerSnapshot): PlayerMemento {
  const items = Array.isArray(s.queue) ? s.queue : []
  const current = s.currentItem
  let currentIndex = current ? items.findIndex((i) => sameQueueItem(i, current)) : 0
  let queue = items
  if (current && currentIndex < 0) {
    queue = [current, ...items]
    currentIndex = 0
  }
  return PlayerMemento.capture({
    items: queue,
    upNext: Array.isArray(s.upNext) ? s.upNext : [],
    currentIndex: Math.max(currentIndex, 0),
    positionSec: Number.isFinite(s.positionSec) ? Math.max(s.positionSec, 0) : 0,
    volume: Number.isFinite(s.volume) ? Math.min(Math.max(s.volume, 0), 1) : 1,
    shuffle: Boolean(s.shuffle),
    repeat: s.repeatMode === 'ALL' || s.repeatMode === 'ONE' ? s.repeatMode : 'OFF'
  })
}
