import type { ItemOperation, PlaylistDto } from '@renderer/api/types'
import { uk } from '@renderer/ui/strings'
import { PlaylistMemento } from './PlaylistMemento'

/** What to send to the server: a batch of item operations, a title/description change, or both (items first). */
export interface PlaylistChange {
  operations?: ItemOperation[]
  meta?: { title?: string; description?: string | null }
}

/**
 * An undoable playlist edit (Command pattern). Commands remember positions and track ids, never itemIds:
 * the server gives an item a new id each time it is added back, so ids are looked up in the current view
 * at the moment of execute/undo.
 */
export interface PlaylistEditCommand {
  readonly label: string
  execute(view: PlaylistDto): PlaylistChange
  undo(view: PlaylistDto): PlaylistChange
}

function itemIdAt(view: PlaylistDto, position: number): string {
  const item = view.items[position]
  if (!item) {
    throw new Error(`No item at position ${position}`)
  }
  return item.id
}

export class AddTracksCommand implements PlaylistEditCommand {
  readonly label = uk.playlistCommands.add
  private at = 0

  /** `position` null → at the end (the actual position is remembered on execute). */
  constructor(
    private readonly trackIds: string[],
    private readonly position: number | null
  ) {}

  execute(view: PlaylistDto): PlaylistChange {
    this.at = this.position ?? view.items.length
    return { operations: this.trackIds.map((trackId, i) => ({ type: 'ADD', trackId, position: this.at + i })) }
  }

  undo(view: PlaylistDto): PlaylistChange {
    return {
      operations: this.trackIds.map((_, i) => ({ type: 'REMOVE', itemId: itemIdAt(view, this.at + i) }))
    }
  }
}

export class RemoveTracksCommand implements PlaylistEditCommand {
  readonly label = uk.playlistCommands.remove
  private readonly positions: number[]
  private trackIds: string[] = []

  constructor(positions: number[]) {
    this.positions = [...new Set(positions)].sort((a, b) => a - b)
  }

  execute(view: PlaylistDto): PlaylistChange {
    this.trackIds = this.positions.map((p) => view.items[p]?.track.id ?? '')
    return { operations: this.positions.map((p) => ({ type: 'REMOVE', itemId: itemIdAt(view, p) })) }
  }

  /** Puts each track back at its old position; ascending order makes every position valid in turn. */
  undo(_view?: PlaylistDto): PlaylistChange {
    return {
      operations: this.positions.map((position, i) => ({
        type: 'ADD',
        trackId: this.trackIds[i] ?? '',
        position
      }))
    }
  }
}

export class MoveTrackCommand implements PlaylistEditCommand {
  readonly label = uk.playlistCommands.move

  constructor(
    private readonly from: number,
    private readonly to: number
  ) {}

  execute(view: PlaylistDto): PlaylistChange {
    return this.from === this.to
      ? {}
      : { operations: [{ type: 'MOVE', itemId: itemIdAt(view, this.from), toPosition: this.to }] }
  }

  undo(view: PlaylistDto): PlaylistChange {
    return this.from === this.to
      ? {}
      : { operations: [{ type: 'MOVE', itemId: itemIdAt(view, this.to), toPosition: this.from }] }
  }
}

export class RenamePlaylistCommand implements PlaylistEditCommand {
  readonly label = uk.playlistCommands.rename
  private oldTitle = ''
  private oldDescription: string | null = null

  /** `description` undefined → left as it is. */
  constructor(
    private readonly title: string,
    private readonly description?: string | null
  ) {}

  execute(view: PlaylistDto): PlaylistChange {
    this.oldTitle = view.title
    this.oldDescription = view.description
    return { meta: this.description === undefined ? { title: this.title } : { title: this.title, description: this.description } }
  }

  undo(_view?: PlaylistDto): PlaylistChange {
    return {
      meta:
        this.description === undefined
          ? { title: this.oldTitle }
          : { title: this.oldTitle, description: this.oldDescription }
    }
  }
}

/** "Відновити початковий стан": the tracks, title and description of a memento; undo returns to before it. */
export class RestoreSnapshotCommand implements PlaylistEditCommand {
  readonly label = uk.playlistCommands.restore
  private before: PlaylistMemento | null = null

  constructor(private readonly target: PlaylistMemento) {}

  execute(view: PlaylistDto): PlaylistChange {
    this.before = PlaylistMemento.of(view)
    return replaceWith(view, this.target)
  }

  undo(view: PlaylistDto): PlaylistChange {
    return this.before ? replaceWith(view, this.before) : {}
  }
}

function replaceWith(view: PlaylistDto, m: PlaylistMemento): PlaylistChange {
  const saved = PlaylistMemento.read(m)
  return {
    operations: [
      ...view.items.map((i): ItemOperation => ({ type: 'REMOVE', itemId: i.id })),
      ...saved.trackIds.map((trackId): ItemOperation => ({ type: 'ADD', trackId }))
    ],
    meta: { title: saved.title, description: saved.description }
  }
}
