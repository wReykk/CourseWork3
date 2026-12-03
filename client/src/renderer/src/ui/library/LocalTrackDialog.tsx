import { useState, type FormEvent } from 'react'
import { useServices } from '@renderer/store/services'
import type { LocalTrack } from '@shared/types'
import { uk } from '../strings'

/**
 * "Відомості про трек" of a local file: title, artist and album as Resonance shows them. The change is kept in
 * the app's settings only; "Відновити з файлу" brings back the file's own tags.
 */
export function LocalTrackDialog({ track, onClose }: { track: LocalTrack; onClose(): void }) {
  const { local } = useServices()
  const [title, setTitle] = useState(track.title)
  const [artist, setArtist] = useState(track.artist)
  const [album, setAlbum] = useState(track.album ?? '')
  const [busy, setBusy] = useState(false)
  const edited = local.isEdited(track.path)

  async function run(action: () => Promise<void>) {
    setBusy(true)
    try {
      await action()
      onClose()
    } finally {
      setBusy(false)
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    void run(() => local.edit(track.path, { title, artist, album }))
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={uk.library.editTitle}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <h2 className="dialog__title">{uk.library.editTitle}</h2>
        <form className="auth-form" onSubmit={submit}>
          <label className="field">
            <span>{uk.tracks.title}</span>
            <input autoFocus maxLength={200} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <label className="field">
            <span>{uk.library.artist}</span>
            <input maxLength={200} value={artist} onChange={(e) => setArtist(e.target.value)} />
          </label>
          <label className="field">
            <span>{uk.tracks.album}</span>
            <input maxLength={200} value={album} onChange={(e) => setAlbum(e.target.value)} />
          </label>
          <p className="hint">{uk.library.editHint}</p>
          <div className="dialog__actions">
            {edited && (
              <button
                className="button button--quiet"
                type="button"
                disabled={busy}
                onClick={() => void run(() => local.resetEdit(track.path))}
              >
                {uk.library.reset}
              </button>
            )}
            <button className="button" type="button" onClick={onClose}>
              {uk.playlists.cancel}
            </button>
            <button className="button button--primary" type="submit" disabled={busy || title.trim().length === 0}>
              {uk.library.save}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
