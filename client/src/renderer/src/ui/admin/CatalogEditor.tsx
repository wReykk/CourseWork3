import { useState, type FormEvent } from 'react'
import { ApiError } from '@renderer/api/errors'
import type { TrackDto } from '@renderer/api/types'
import { useServices } from '@renderer/store/services'
import { formatDuration } from '../common/format'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'

/** Fix tags or remove a track (ФВ-08). Removing deletes the file and takes the track out of every playlist. */
export function CatalogEditor() {
  const { api, store } = useServices()
  const tracks = useLoad(() => api.catalog.tracks({ size: 100 }), [])
  const [editing, setEditing] = useState<TrackDto | null>(null)
  const report = (e: unknown) => store.getState().notify(e instanceof ApiError ? e.message : String(e), 'error')

  async function remove(track: TrackDto) {
    if (!window.confirm(uk.admin.confirmDelete(track.title))) return
    try {
      await api.admin.deleteTrack(track.id)
      store.getState().notify(uk.admin.trackDeleted)
      tracks.reload()
    } catch (e) {
      report(e)
    }
  }

  if (tracks.loading) return <p className="hint">{uk.loading}</p>
  return (
    <>
      <table className="table">
        <thead>
          <tr>
            <th>{uk.admin.title}</th>
            <th>{uk.catalog.artists}</th>
            <th>{uk.tracks.album}</th>
            <th>{uk.tracks.format}</th>
            <th className="num">{uk.tracks.duration}</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {tracks.data?.items.map((t) => (
            <tr key={t.id}>
              <td>{t.title}</td>
              <td>{t.artists.map((a) => a.name).join(', ')}</td>
              <td>{t.album?.title}</td>
              <td>{t.files[0]?.format}</td>
              <td className="num">{formatDuration(t.durationSec)}</td>
              <td className="table__actions">
                <button className="button button--quiet" onClick={() => setEditing(t)}>
                  {uk.admin.edit}
                </button>
                <button className="button button--quiet button--danger" onClick={() => void remove(t)}>
                  {uk.admin.deleteTrack}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {editing && (
        <TrackEditDialog
          track={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null)
            store.getState().notify(uk.admin.trackSaved)
            tracks.reload()
          }}
          onError={report}
        />
      )}
    </>
  )
}

function TrackEditDialog({
  track,
  onClose,
  onSaved,
  onError
}: {
  track: TrackDto
  onClose(): void
  onSaved(): void
  onError(e: unknown): void
}) {
  const { api } = useServices()
  const [title, setTitle] = useState(track.title)
  const [number, setNumber] = useState(track.trackNumber?.toString() ?? '')
  const [artists, setArtists] = useState(track.artists.map((a) => a.name).join(', '))
  const [genres, setGenres] = useState(track.genres.join(', '))

  const split = (text: string) =>
    text
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)

  async function submit(e: FormEvent) {
    e.preventDefault()
    try {
      await api.admin.updateTrack(track.id, {
        title: title.trim(),
        ...(number.trim() ? { trackNumber: Number(number) } : {}),
        artists: split(artists),
        genres: split(genres)
      })
      onSaved()
    } catch (err) {
      onError(err)
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={uk.admin.editTrack}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <h2 className="dialog__title">{uk.admin.editTrack}</h2>
        <form className="auth-form" onSubmit={(e) => void submit(e)}>
          <label className="field">
            <span>{uk.admin.title}</span>
            <input required value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>{uk.admin.trackNumber}</span>
            <input type="number" min={1} max={32767} value={number} onChange={(e) => setNumber(e.target.value)} />
          </label>
          <label className="field">
            <span>{uk.admin.artists}</span>
            <input required value={artists} onChange={(e) => setArtists(e.target.value)} />
          </label>
          <label className="field">
            <span>{uk.admin.genres}</span>
            <input value={genres} onChange={(e) => setGenres(e.target.value)} />
          </label>
          <div className="dialog__actions">
            <button className="button" type="button" onClick={onClose}>
              {uk.admin.cancel}
            </button>
            <button className="button button--primary" type="submit">
              {uk.admin.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
