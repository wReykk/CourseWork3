import { useState } from 'react'
import type { AlbumDto, ArtistDto } from '@renderer/api/types'
import { useAppState, useServices } from '@renderer/store/services'
import { Cover } from '../common/Cover'
import { tracksWord } from '../common/format'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'

type Tab = 'genres' | 'albums' | 'artists'

/** The catalog (ФВ-05): genres (each opens all its tracks), albums, artists. */
export function HomePage() {
  const [tab, setTab] = useState<Tab>('genres')
  return (
    <section className="page">
      <header className="page__head">
        <h1>{uk.nav.home}</h1>
        <div className="tabs" role="tablist">
          {(['genres', 'albums', 'artists'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>
              {uk.catalog[t]}
            </button>
          ))}
        </div>
      </header>
      {tab === 'genres' && <GenreGrid />}
      {tab === 'albums' && <AlbumGrid />}
      {tab === 'artists' && <ArtistList />}
    </section>
  )
}

/** One card per genre with its size; a card opens the genre page (all its tracks). */
function GenreGrid() {
  const { api } = useServices()
  const navigate = useAppState((s) => s.navigate)
  const genres = useLoad(() => api.catalog.genres(), [])

  if (genres.loading) return <p className="hint">{uk.loading}</p>
  if (!genres.data?.length) return <p className="empty">{uk.catalog.emptyCatalog}</p>
  return (
    <div className="genre-grid">
      {genres.data.map((g, i) => (
        <button
          key={g.id}
          className={`genre-card genre-card--${i % 6}`}
          onClick={() => navigate({ name: 'genre', id: g.id })}
        >
          <span className="genre-card__name">{g.name}</span>
          <span className="genre-card__count">{`${g.trackCount} ${tracksWord(g.trackCount)}`}</span>
        </button>
      ))}
    </div>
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
