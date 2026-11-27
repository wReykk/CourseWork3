import { useEffect, useState } from 'react'
import { ApiError } from '@renderer/api/errors'
import { useServices } from '@renderer/store/services'

/** Opens playlist `id` in the shared editor and re-renders on every change of it. */
export function usePlaylistEditor(id: string) {
  const { editor, store } = useServices()
  const [, setRevision] = useState(0)

  useEffect(() => editor.onChange(() => setRevision((r) => r + 1)), [editor])

  useEffect(() => {
    editor.open(id).catch((e: unknown) => {
      store.getState().notify(e instanceof ApiError ? e.message : String(e), 'error')
    })
  }, [editor, id, store])

  const playlist = editor.playlist?.id === id ? editor.playlist : null
  return {
    editor,
    playlist,
    canUndo: playlist !== null && editor.canUndo,
    canRedo: playlist !== null && editor.canRedo,
    isModified: playlist !== null && editor.isModified
  }
}
