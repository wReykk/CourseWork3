import { useState, type DragEvent } from 'react'
import type { PlayableItem } from '@renderer/audio/types'
import { useServices } from '@renderer/store/services'
import { formatDate } from '../common/format'
import { useLoad, useModel } from '../common/hooks'
import { uk } from '../strings'
import { TrackList, type TrackListProps } from '../tracks/TrackList'
import { catalogItems, usePlayback } from '../tracks/usePlayback'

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

/** Files from this computer (ФВ-10): dialogs, drag and drop, saved folders. Works offline. */
export function LocalFilesPage() {
  const { local, bridge } = useServices()
  const { play, playingId } = usePlayback()
  const tracks = useModel(
    (cb) => local.onChange(cb),
    () => local.tracksSnapshot
  )
  const [dragging, setDragging] = useState(false)
  const items: PlayableItem[] = tracks.map((track) => ({ kind: 'LOCAL', track }))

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
      {items.length === 0 ? (
        <p className="empty">{uk.library.localEmpty}</p>
      ) : (
        <TrackList items={items} onPlay={(i) => play(items, i)} playingTrackId={playingId} />
      )}
    </section>
  )
}
