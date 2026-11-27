import { useState, type DragEvent } from 'react'
import { ApiError } from '@renderer/api/errors'
import type { ImportResult } from '@renderer/api/types'
import { useServices } from '@renderer/store/services'
import { uk } from '../strings'

/** Upload audio files to the catalog (ФВ-04); the server reads tags and tells which files it skipped. */
export function UploadTracks() {
  const { api } = useServices()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<ImportResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dragging, setDragging] = useState(false)

  async function send(files: File[]) {
    if (files.length === 0) return
    setBusy(true)
    setError(null)
    setResult(null)
    try {
      setResult(await api.admin.upload(files))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void send([...e.dataTransfer.files])
  }

  return (
    <div
      className={dragging ? 'upload upload--active' : 'upload'}
      onDragOver={(e) => {
        e.preventDefault()
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <label className="button button--primary upload__pick">
        {uk.admin.chooseFiles}
        <input
          type="file"
          multiple
          hidden
          aria-label={uk.admin.chooseFiles}
          accept="audio/*,.mp3,.flac,.wav,.ogg,.opus,.m4a,.aac"
          onChange={(e) => {
            void send([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </label>
      <p className="hint">{uk.admin.dropFiles}</p>
      {busy && <p className="hint">{uk.admin.uploading}</p>}
      {result && (
        <div className="upload__result" role="status">
          <p>{uk.admin.imported(result.imported.length)}</p>
          {result.skipped.length > 0 && <p className="form-error">{uk.admin.skipped(result.skipped.join(', '))}</p>}
        </div>
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </div>
  )
}
