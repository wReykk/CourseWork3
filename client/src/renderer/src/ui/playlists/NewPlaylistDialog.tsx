import { useRef, useState, type FormEvent } from 'react'
import { useServices } from '@renderer/store/services'
import { uk } from '../strings'

/**
 * "Новий плейлист": the title may stay empty — the server then names it «Мій плейлист №N». The same dialog
 * creates a playlist from an M3U file (ФВ-22).
 */
export function NewPlaylistDialog({ onClose }: { onClose(): void }) {
  const { playlists, store } = useServices()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [busy, setBusy] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  async function importFile(file: File | undefined) {
    if (!file) return
    setBusy(true)
    const created = await playlists.importM3u(file)
    setBusy(false)
    if (created) {
      onClose()
      store.getState().navigate({ name: 'playlist', id: created.id })
    }
  }

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const created = await playlists.create(title, description)
    setBusy(false)
    if (created) {
      onClose()
      store.getState().navigate({ name: 'playlist', id: created.id })
    }
  }

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={uk.playlists.newPlaylist}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <h2 className="dialog__title">{uk.playlists.newPlaylist}</h2>
        <form className="auth-form" onSubmit={(e) => void submit(e)}>
          <label className="field">
            <span>{uk.playlists.title}</span>
            <input autoFocus maxLength={100} value={title} onChange={(e) => setTitle(e.target.value)} />
          </label>
          <p className="hint">{uk.playlists.titleHint}</p>
          <label className="field">
            <span>{uk.playlists.description}</span>
            <textarea rows={3} maxLength={1000} value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
          <p className="hint">
            {uk.playlists.importHint}{' '}
            <button className="link-button" type="button" disabled={busy} onClick={() => fileInput.current?.click()}>
              {uk.playlists.importFromFile}
            </button>
          </p>
          <input
            ref={fileInput}
            data-testid="m3u-input"
            type="file"
            accept=".m3u,.m3u8,audio/x-mpegurl"
            hidden
            onChange={(e) => {
              void importFile(e.target.files?.[0])
              e.target.value = ''
            }}
          />
          <div className="dialog__actions">
            <button className="button" type="button" onClick={onClose}>
              {uk.playlists.cancel}
            </button>
            <button className="button button--primary" type="submit" disabled={busy}>
              {uk.playlists.create}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
