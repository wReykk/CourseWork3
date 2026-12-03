import { ApiError } from '@renderer/api/errors'
import type { ItemOperation, PlaylistDto, TrackDto } from '@renderer/api/types'
import type { PlaylistApi } from './PlaylistEditor'
import type { PlaylistChange } from './commands'

export function track(id: string): TrackDto {
  return {
    id,
    title: id,
    artists: [],
    album: null,
    trackNumber: null,
    durationSec: 60,
    genres: [],
    files: [],
    liked: false
  }
}

/**
 * Behaves like the server's playlist endpoints: checks `version`, applies a batch all-or-nothing, gives every
 * ADD a brand-new itemId and bumps the version on each change.
 */
export class FakePlaylistServer implements PlaylistApi {
  playlist: PlaylistDto
  failNetwork = false
  calls = 0
  private seq = 0

  constructor(trackIds: string[], title = 'Плейлист', description: string | null = 'опис') {
    this.playlist = {
      id: 'p1',
      title,
      description,
      isPublic: false,
      version: 0,
      updatedAt: '2026-12-01T00:00:00Z',
      items: trackIds.map((t, i) => ({ id: this.newId(), position: i, track: track(t), local: null, addedAt: 'x' })),
      totalDurationSec: 0
    }
  }

  /** Track ids in order; a local file shows as `local:<path>`. */
  get trackIds(): string[] {
    return this.playlist.items.map((i) => i.track?.id ?? `local:${i.local?.path}`)
  }

  /** Someone else edits the playlist (another device). */
  editElsewhere(): void {
    this.playlist = { ...this.playlist, version: this.playlist.version + 1 }
  }

  async get(): Promise<PlaylistDto> {
    this.guard()
    return structuredClone(this.playlist)
  }

  async applyOperations(_id: string, version: number, operations: ItemOperation[]): Promise<PlaylistDto> {
    this.guard(version)
    const items = [...this.playlist.items]
    for (const op of operations) {
      if (op.type === 'ADD') {
        const at = op.position ?? items.length
        if (at < 0 || at > items.length) throw new ApiError(400, 'VALIDATION_ERROR', 'bad position')
        if (!op.trackId === !op.local) throw new ApiError(400, 'VALIDATION_ERROR', 'trackId or local')
        const added = op.local
          ? { track: null, local: op.local }
          : { track: track(op.trackId ?? ''), local: null }
        items.splice(at, 0, { id: this.newId(), position: 0, ...added, addedAt: 'x' })
      } else {
        const index = items.findIndex((i) => i.id === op.itemId)
        if (index < 0) throw new ApiError(400, 'VALIDATION_ERROR', 'Елемент плейлиста не знайдено')
        const [item] = items.splice(index, 1)
        if (op.type === 'MOVE') {
          if (op.toPosition < 0 || op.toPosition > items.length) throw new ApiError(400, 'VALIDATION_ERROR', 'bad')
          items.splice(op.toPosition, 0, item!)
        }
      }
    }
    this.playlist = {
      ...this.playlist,
      version: this.playlist.version + 1,
      items: items.map((i, position) => ({ ...i, position }))
    }
    return structuredClone(this.playlist)
  }

  async update(
    _id: string,
    body: { title?: string; description?: string | null; version: number }
  ): Promise<PlaylistDto> {
    this.guard(body.version)
    this.playlist = {
      ...this.playlist,
      title: body.title ?? this.playlist.title,
      description: body.description === undefined ? this.playlist.description : body.description,
      version: this.playlist.version + 1
    }
    return structuredClone(this.playlist)
  }

  /** Applies a command's change the way PlaylistEditor does, for tests of commands alone. */
  async apply(change: PlaylistChange): Promise<PlaylistDto> {
    if (change.operations?.length) await this.applyOperations('p1', this.playlist.version, change.operations)
    if (change.meta) await this.update('p1', { ...change.meta, version: this.playlist.version })
    return structuredClone(this.playlist)
  }

  private guard(version?: number): void {
    this.calls++
    if (this.failNetwork) throw ApiError.network()
    if (version !== undefined && version !== this.playlist.version) {
      throw new ApiError(409, 'VERSION_CONFLICT', 'Плейлист було змінено в іншому місці')
    }
  }

  private newId(): string {
    return `item-${++this.seq}`
  }
}
