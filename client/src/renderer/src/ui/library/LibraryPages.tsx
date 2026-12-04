import { useState, type DragEvent } from 'react'
import type { PlayableItem } from '@renderer/audio/types'
import { useServices } from '@renderer/store/services'
import { findLocal, sortLocal, type LocalSort } from '@renderer/library/localLibrary'
import type { LocalTrack } from '@shared/types'
import { formatDate } from '../common/format'
import { useLoad, useModel } from '../common/hooks'
import { uk } from '../strings'
import { TrackList, type TrackListProps } from '../tracks/TrackList'
import { catalogItems, usePlayback } from '../tracks/usePlayback'
import { LocalTrackDialog } from './LocalTrackDialog'

type PlaylistProps = Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'>

/** Liked tracks (ФВ-27), newest first. */
export function LikesPage({ playlistProps }: { playlistProps?: PlaylistProps }) {
  const { api } = useServices()
  const { play, playingId } = usePlayback()
  const likes = useLoad(() => api.me.likes({ size: 100 }), [])
  const items = catalogItems(likes.data?.items ?? [])
  return (
    <section className="page">
      <header className="page__head">
        <h1>{uk.nav.likes}</h1>
      </header>
      {likes.loading ? (
        <p className="hint">{uk.loading}</p>
      ) : items.length === 0 ? (
        <p className="empty">{uk.library.likesEmpty}</p>
      ) : (
        <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} {...playlistProps} />
      )}
    </section>
  )
}

/** Listening history (ФВ-28), newest first. */
export function HistoryPage({ playlistProps }: { playlistProps?: PlaylistProps }) {
  const { api } = useServices()
  const { play, playingId } = usePlayback()
  const history = useLoad(() => api.me.history(100), [])
  const entries = history.data ?? []
  const items = catalogItems(entries.map((e) => e.track))
  return (
    <section className="page">
      <header className="page__head">
        <h1>{uk.nav.history}</h1>
      </header>
      {history.loading ? (
        <p className="hint">{uk.loading}</p>
      ) : items.length === 0 ? (
        <p className="empty">{uk.library.historyEmpty}</p>
      ) : (
        <TrackList
          items={items}
          onPlay={(i) => play(items, i)}
          playingTrackId={playingId}
          trailing={(_item, i) => <span className="hint">{entries[i] ? formatDate(entries[i].playedAt) : ''}</span>}
          {...playlistProps}
        />
      )}
    </section>
  )
}

/**
 * Files from this computer (ФВ-10): dialogs, drag and drop, saved folders. Works offline. A track can be renamed
 * or removed from this list; both stay inside the app, the files on disk are not touched.
 */
export function LocalFilesPage({ playlistProps }: { playlistProps?: PlaylistProps }) {
  const { local, bridge, store } = useServices()
  const { play, playingId } = usePlayback()
  const tracks = useModel(
    (cb) => local.onChange(cb),
    () => local.tracksSnapshot
  )
  const [dragging, setDragging] = useState(false)
  const [editing, setEditing] = useState<LocalTrack | null>(null)
  const [query, setQuery] = useState('')
  const [sortBy, setSortBy] = useState<LocalSort>('title')
  const shown = sortLocal(findLocal(tracks, query), sortBy)
  const items: PlayableItem[] = shown.map((track) => ({ kind: 'LOCAL', track }))

  async function remove(track: LocalTrack) {
    if (!window.confirm(uk.library.confirmRemove(track.title))) return
    await local.remove(track.path)
    store.getState().notify(uk.library.removed(track.title))
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    const paths = [...e.dataTransfer.files].map((f) => bridge.local.pathForFile(f))
    void local.dropPaths(paths)
  }

  return (
    <section
      className={dragging ? 'page drop-zone drop-zone--active' : 'page drop-zone'}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <header className="page__head">
        <h1>{uk.nav.local}</h1>
        <div className="toolbar">
          <button className="button button--primary" onClick={() => void local.addFiles()}>
            {uk.library.addFiles}
          </button>
          <button className="button" onClick={() => void local.addFolder()}>
            {uk.library.addFolder}
          </button>
          <button className="button button--quiet" onClick={() => void local.rescan()}>
            {uk.library.rescan}
          </button>
        </div>
      </header>
      <p className="hint">{uk.library.dropHint}</p>
      {tracks.length > 0 && (
        <div className="local-tools">
          <input
            className="input local-tools__search"
            type="search"
            aria-label={uk.library.search}
            placeholder={uk.library.searchPlaceholder}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="local-tools__sort">
            <span aria-hidden="true">{uk.library.sortBy}</span>
            <select
              className="input"
              aria-label={uk.library.sortBy}
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as LocalSort)}
            >
              {(Object.keys(uk.library.sort) as LocalSort[]).map((key) => (
                <option key={key} value={key}>
                  {uk.library.sort[key]}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}
      {tracks.length === 0 ? (
        <p className="empty">{uk.library.localEmpty}</p>
      ) : items.length === 0 ? (
        <p className="empty">{uk.library.nothingFound}</p>
      ) : (
        <TrackList
          items={items}
          onPlay={(i) => play(items, i)}
          playingTrackId={playingId}
          {...playlistProps}
          onEditLocal={setEditing}
          onRemoveLocal={(track) => void remove(track)}
        />
      )}
      {editing && <LocalTrackDialog track={editing} onClose={() => setEditing(null)} />}
    </section>
  )
}
