import type { Api } from '@renderer/api/endpoints'
import type { TrackDto } from '@renderer/api/types'
import { useServices } from '@renderer/store/services'
import { formatDuration, tracksWord } from '../common/format'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'
import { TrackList, type TrackListProps } from '../tracks/TrackList'
import { catalogItems, usePlayback } from '../tracks/usePlayback'

type PlaylistProps = Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'>

/** The biggest page the server gives at once. */
const PAGE = 100

/** Every track of a genre, page after page: playing a genre must cover all of it, not the first page. */
export async function loadGenreTracks(catalog: Api['catalog'], genreId: string): Promise<TrackDto[]> {
  const all: TrackDto[] = []
  for (let page = 0; ; page++) {
    const result = await catalog.tracks({ genre: genreId, page, size: PAGE })
    all.push(...result.items)
    if (result.items.length === 0 || all.length >= result.total) return all
  }
}

/** One genre: all its tracks; "Відтворити все" and a row both play the whole genre. */
export function GenrePage({ id, playlistProps }: { id: string; playlistProps?: PlaylistProps }) {
  const { api } = useServices()
  const { play, playingId } = usePlayback()
  const genres = useLoad(() => api.catalog.genres(), [])
  const tracks = useLoad(() => loadGenreTracks(api.catalog, id), [id])
  const genre = genres.data?.find((g) => g.id === id)

  if (tracks.loading) return <p className="hint">{uk.loading}</p>
  const items = catalogItems(tracks.data ?? [])
  const total = items.reduce((sum, i) => sum + i.track.durationSec, 0)

  return (
    <section className="page">
      <header className="hero hero--genre">
        <div className="genre-badge" aria-hidden="true">
          {genre?.name.slice(0, 1) ?? ''}
        </div>
        <div className="hero__text">
          <p className="hint">{uk.catalog.genre}</p>
          <h1>{genre?.name ?? ''}</h1>
          <p className="hint">{`${items.length} ${tracksWord(items.length)}, ${formatDuration(total)}`}</p>
          <button className="button button--primary" disabled={items.length === 0} onClick={() => play(items, 0)}>
            {uk.catalog.playAll}
          </button>
        </div>
      </header>
      <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} {...playlistProps} />
    </section>
  )
}
