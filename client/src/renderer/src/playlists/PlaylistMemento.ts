import type { PlaylistDto } from '@renderer/api/types'

interface Saved {
  title: string
  description: string | null
  trackIds: string[]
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
      trackIds: playlist.items.map((i) => i.track.id)
    })
  }

  /** @internal for playlists/ */
  static read(m: PlaylistMemento): Readonly<Saved> {
    return m.saved
  }

  /** True when `playlist` looks exactly like the saved state. */
  matches(playlist: PlaylistDto): boolean {
    const ids = playlist.items.map((i) => i.track.id)
    return (
      playlist.title === this.saved.title &&
      playlist.description === this.saved.description &&
      ids.length === this.saved.trackIds.length &&
      ids.every((id, i) => id === this.saved.trackIds[i])
    )
  }
}
