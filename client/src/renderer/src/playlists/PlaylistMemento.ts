import type { PlaylistDto } from '@renderer/api/types'
import { sourceKey, sourceOf, type ItemSource } from './itemSource'

interface Saved {
  title: string
  description: string | null
  /** Catalog tracks and local files, in order. */
  sources: ItemSource[]
}

/**
 * The playlist as it was when the editor opened it (Memento): "Відновити початковий стан" returns to it
 * (табл. 1.7, крок 2 і 3в). Opaque outside `playlists/`.
 */
export class PlaylistMemento {
  private constructor(private readonly saved: Readonly<Saved>) {}

  static of(playlist: PlaylistDto): PlaylistMemento {
    return new PlaylistMemento({
      title: playlist.title,
      description: playlist.description,
      sources: playlist.items.map(sourceOf)
    })
  }

  /** @internal for playlists/ */
  static read(m: PlaylistMemento): Readonly<Saved> {
    return m.saved
  }

  /** True when `playlist` looks exactly like the saved state. */
  matches(playlist: PlaylistDto): boolean {
    const keys = playlist.items.map((i) => sourceKey(sourceOf(i)))
    return (
      playlist.title === this.saved.title &&
      playlist.description === this.saved.description &&
      keys.length === this.saved.sources.length &&
      keys.every((key, i) => key === sourceKey(this.saved.sources[i]!))
    )
  }
}
