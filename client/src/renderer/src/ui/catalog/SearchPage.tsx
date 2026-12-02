import { useState } from 'react'
import type { SearchResultDto } from '@renderer/api/types'
import { useAppState, useServices } from '@renderer/store/services'
import { useDebounced, useLoad } from '../common/hooks'
import { uk } from '../strings'
import { TrackList, type TrackListProps } from '../tracks/TrackList'
import { catalogItems, usePlayback } from '../tracks/usePlayback'

const EMPTY: SearchResultDto = { tracks: [], artists: [], albums: [] }

/** Search as you type (ФВ-06): the request goes 300 ms after the last keystroke, from 2 characters on. */
export function SearchPage({ playlistProps }: { playlistProps?: Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'> }) {
  const { api } = useServices()
  const navigate = useAppState((s) => s.navigate)
  const { play, playingId } = usePlayback()
  const [query, setQuery] = useState('')
  const q = useDebounced(query.trim(), 300)
  const result = useLoad(() => (q.length >= 2 ? api.catalog.search(q) : Promise.resolve(EMPTY)), [q])
  const data = result.data ?? EMPTY
  const items = catalogItems(data.tracks)
  const nothing = q.length >= 2 && !result.loading && !data.tracks.length && !data.artists.length && !data.albums.length

  return (
    <section className="page">
      <header className="page__head page__head--stack">
        <h1>{uk.nav.search}</h1>
        <input
          className="input search-input"
          type="search"
          autoFocus
          aria-label={uk.nav.search}
          placeholder={uk.catalog.searchPlaceholder}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {q.length < 2 && <p className="hint">{uk.catalog.searchHint}</p>}
      </header>
      {nothing && <p className="empty">{uk.catalog.nothingFound}</p>}
      {data.artists.length > 0 && (
        <>
          <h2 className="section-title">{uk.catalog.artists}</h2>
          <ul className="inline-list">
            {data.artists.map((a) => (
              <li key={a.id}>
                <button className="chip" onClick={() => navigate({ name: 'artist', id: a.id })}>
                  {a.name}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {data.albums.length > 0 && (
        <>
          <h2 className="section-title">{uk.catalog.albums}</h2>
          <ul className="inline-list">
            {data.albums.map((a) => (
              <li key={a.id}>
                <button className="chip" onClick={() => navigate({ name: 'album', id: a.id })}>
                  {a.title}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      {data.tracks.length > 0 && (
        <>
          <h2 className="section-title">{uk.catalog.tracks}</h2>
          <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} {...playlistProps} />
        </>
      )}
    </section>
  )
}
