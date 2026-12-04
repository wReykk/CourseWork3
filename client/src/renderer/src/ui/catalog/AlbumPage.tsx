import { useAppState, useServices } from '@renderer/store/services'
import { Cover } from '../common/Cover'
import { formatDuration, tracksWord } from '../common/format'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'
import { TrackList, type TrackListProps } from '../tracks/TrackList'
import { catalogItems, usePlayback } from '../tracks/usePlayback'

type PlaylistProps = Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'>

export function AlbumPage({ id, playlistProps }: { id: string; playlistProps?: PlaylistProps }) {
  const { api } = useServices()
  const navigate = useAppState((s) => s.navigate)
  const { play, playingId } = usePlayback()
  const album = useLoad(() => api.catalog.album(id), [id])

  if (album.loading) return <p className="hint">{uk.loading}</p>
  if (!album.data) return <p className="empty">{uk.catalog.nothingFound}</p>
  const a = album.data
  const items = catalogItems(a.tracks)
  const total = a.tracks.reduce((sum, t) => sum + t.durationSec, 0)

  return (
    <section className="page">
      <header className="hero">
        <Cover url={a.coverUrl} title={a.title} size={168} />
        <div className="hero__text">
          <h1>{a.title}</h1>
          <p className="hero__meta">
            {a.artists.map((artist, i) => (
              <span key={artist.id}>
                {i > 0 && ', '}
                <button className="link-button" onClick={() => navigate({ name: 'artist', id: artist.id })}>
                  {artist.name}
                </button>
              </span>
            ))}
          </p>
          <p className="hint">
            {[a.releaseYear, `${a.tracks.length} ${tracksWord(a.tracks.length)}`, formatDuration(total)]
              .filter(Boolean)
              .join(', ')}
          </p>
          <button className="button button--primary" disabled={items.length === 0} onClick={() => play(items, 0)}>
            {uk.catalog.playAll}
          </button>
        </div>
      </header>
      <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} {...playlistProps} />
    </section>
  )
}

export function ArtistPage({ id, playlistProps }: { id: string; playlistProps?: PlaylistProps }) {
  const { api } = useServices()
  const navigate = useAppState((s) => s.navigate)
  const { play, playingId } = usePlayback()
  const artist = useLoad(() => api.catalog.artist(id), [id])

  if (artist.loading) return <p className="hint">{uk.loading}</p>
  if (!artist.data) return <p className="empty">{uk.catalog.nothingFound}</p>
  const a = artist.data
  const items = catalogItems(a.topTracks)

  return (
    <section className="page">
      <header className="page__head page__head--stack">
        <h1>{a.name}</h1>
        {a.bio && <p className="bio">{a.bio}</p>}
      </header>
      <h2 className="section-title">{uk.catalog.topTracks}</h2>
      <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} {...playlistProps} />
      {a.albums.length > 0 && (
        <>
          <h2 className="section-title">{uk.catalog.albums}</h2>
          <ul className="album-grid">
            {a.albums.map((al) => (
              <li key={al.id}>
                <button className="album-card" onClick={() => navigate({ name: 'album', id: al.id })}>
                  <Cover url={al.coverUrl} title={al.title} size={160} />
                  <span className="album-card__title">{al.title}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
