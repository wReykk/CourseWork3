import { useState } from 'react'
import type { AlbumDto, ArtistDto, TrackDto } from '@renderer/api/types'
import { useAppState, useServices } from '@renderer/store/services'
import { Cover } from '../common/Cover'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'
import { TrackList, type TrackListProps } from '../tracks/TrackList'
import { catalogItems, usePlayback } from '../tracks/usePlayback'

type Tab = 'tracks' | 'albums' | 'artists'
const PAGE = 50

/** The catalog (ФВ-05): tracks with a genre filter, albums, artists. */
export function HomePage({ playlistProps }: { playlistProps?: Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'> }) {
  const [tab, setTab] = useState<Tab>('tracks')
  return (
    <section className="page">
      <header className="page__head">
        <h1>{uk.nav.home}</h1>
        <div className="tabs" role="tablist">
          {(['tracks', 'albums', 'artists'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>
              {uk.catalog[t]}
            </button>
          ))}
        </div>
      </header>
      {tab === 'tracks' && <CatalogTracks playlistProps={playlistProps} />}
      {tab === 'albums' && <AlbumGrid />}
      {tab === 'artists' && <ArtistList />}
    </section>
  )
}

function CatalogTracks({ playlistProps }: { playlistProps?: Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'> }) {
  const { api } = useServices()
  const { play, playingId } = usePlayback()
  const [genre, setGenre] = useState<string | undefined>()
  // Pages loaded with "Показати ще" belong to the genre they were loaded for.
  const [loaded, setLoaded] = useState<{ genre?: string; page: number; items: TrackDto[] }>({ page: 0, items: [] })
  const genres = useLoad(() => api.catalog.genres(), [])
  const first = useLoad(() => api.catalog.tracks({ genre, page: 0, size: PAGE }), [genre])
  const extra = loaded.genre === genre ? loaded.items : []
  const page = loaded.genre === genre ? loaded.page : 0

  const tracks = [...(first.data?.items ?? []), ...extra]
  const total = first.data?.total ?? 0
  const items = catalogItems(tracks)

  async function more() {
    const next = page + 1
    const result = await api.catalog.tracks({ genre, page: next, size: PAGE })
    setLoaded({ genre, page: next, items: [...extra, ...result.items] })
  }

  return (
    <>
      <div className="chips" role="group" aria-label={uk.catalog.allGenres}>
        <button className="chip" aria-pressed={!genre} onClick={() => setGenre(undefined)}>
          {uk.catalog.allGenres}
        </button>
        {genres.data?.map((g) => (
          <button key={g.id} className="chip" aria-pressed={genre === g.id} onClick={() => setGenre(g.id)}>
            {g.name}
          </button>
        ))}
      </div>
      {first.loading ? (
        <p className="hint">{uk.loading}</p>
      ) : total === 0 && !genre ? (
        <p className="empty">{uk.catalog.emptyCatalog}</p>
      ) : (
        <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} {...playlistProps} />
      )}
      {tracks.length < total && (
        <button className="button" onClick={() => void more()}>
          {uk.catalog.loadMore}
        </button>
      )}
    </>
  )
}

function AlbumGrid() {
  const { api } = useServices()
  const navigate = useAppState((s) => s.navigate)
  const albums = useLoad(() => api.catalog.albums({ size: 100 }), [])
  if (albums.loading) return <p className="hint">{uk.loading}</p>
  if (!albums.data?.items.length) return <p className="empty">{uk.tracks.empty}</p>
  return (
    <ul className="album-grid">
      {albums.data.items.map((a: AlbumDto) => (
        <li key={a.id}>
          <button className="album-card" onClick={() => navigate({ name: 'album', id: a.id })}>
            <Cover url={a.coverUrl} title={a.title} size={160} />
            <span className="album-card__title">{a.title}</span>
            <span className="album-card__meta">
              {a.artists.map((x) => x.name).join(', ')}
              {a.releaseYear ? `, ${a.releaseYear}` : ''}
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

function ArtistList() {
  const { api } = useServices()
  const navigate = useAppState((s) => s.navigate)
  const artists = useLoad(() => api.catalog.artists({ size: 100 }), [])
  if (artists.loading) return <p className="hint">{uk.loading}</p>
  if (!artists.data?.items.length) return <p className="empty">{uk.tracks.empty}</p>
  return (
    <ul className="plain-list">
      {artists.data.items.map((a: ArtistDto) => (
        <li key={a.id}>
          <button className="link-button link-button--large" onClick={() => navigate({ name: 'artist', id: a.id })}>
            {a.name}
          </button>
        </li>
      ))}
    </ul>
  )
}
