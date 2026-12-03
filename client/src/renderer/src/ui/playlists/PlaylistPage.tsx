import { useEffect, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import type { PlaylistItemDto } from '@renderer/api/types'
import type { PlayableItem } from '@renderer/audio/types'
import { sourceOf } from '@renderer/playlists/itemSource'
import type { LocalTrack } from '@shared/types'
import { MoveTrackCommand, RemoveTracksCommand, RenamePlaylistCommand } from '@renderer/playlists/commands'
import { useServices } from '@renderer/store/services'
import { formatDuration } from '../common/format'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'
import { setDraggedTracks } from '../tracks/dragTracks'
import { TrackList } from '../tracks/TrackList'
import { usePlayback } from '../tracks/usePlayback'
import { usePlaylistEditor } from './usePlaylistEditor'

const ROW_TYPE = 'text/x-resonance-row'

/** A local item as the player sees it: the file found on this computer, or the tags the playlist keeps. */
function toPlayable(item: PlaylistItemDto, found: Map<string, LocalTrack> | null): PlayableItem {
  if (item.track) return { kind: 'CATALOG', track: item.track }
  const local = item.local!
  const track = found?.get(local.path) ?? { ...local, album: null, codec: null, bitrateKbps: null, sampleRateHz: null }
  return { kind: 'LOCAL', track }
}

/**
 * One playlist (табл. 1.6–1.7): drag rows to reorder, Delete or × to remove, Ctrl+Z / Ctrl+Y to undo and redo,
 * "Відновити початковий стан", rename by clicking the title, export to M3U, delete the playlist. Local files
 * of the playlist play from this computer; one that is not here is shown unavailable and skipped.
 */
export function PlaylistPage({ id }: { id: string }) {
  const services = useServices()
  const { editor, playlist, canUndo, canRedo, isModified } = usePlaylistEditor(id)
  const { play, playingId } = usePlayback()
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [anchor, setAnchor] = useState<number | null>(null)
  const [renaming, setRenaming] = useState(false)
  const [busy, setBusy] = useState(false)

  const localPaths = playlist?.items.flatMap((i) => (i.local ? [i.local.path] : [])) ?? []
  const found = useLoad(() => services.local.resolve(localPaths), [localPaths.join('\n')])
  const items: PlayableItem[] = playlist?.items.map((i) => toPlayable(i, found.data)) ?? []
  const missing = (index: number) => {
    const local = playlist?.items[index]?.local
    return !!local && !!found.data && !found.data.has(local.path)
  }
  /** Plays the list from `index`, leaving out local files that are not on this computer. */
  function playFrom(index: number) {
    const kept = items.map((item, i) => ({ item, i })).filter(({ i }) => !missing(i))
    const start = Math.max(
      kept.findIndex(({ i }) => i >= index),
      0
    )
    if (kept.length > 0) play(kept.map(({ item }) => item), start)
  }

  async function act(run: () => Promise<boolean>) {
    setBusy(true)
    try {
      if (await run()) setSelected(new Set())
    } finally {
      setBusy(false)
    }
  }
  const actRef = useRef(act)
  const selectedRef = useRef(selected)
  useEffect(() => {
    actRef.current = act
    selectedRef.current = selected
  })

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return
      const ctrl = e.ctrlKey || e.metaKey
      if (ctrl && e.code === 'KeyZ' && !e.shiftKey) {
        e.preventDefault()
        void actRef.current(() => editor.undo())
      } else if (ctrl && (e.code === 'KeyY' || (e.code === 'KeyZ' && e.shiftKey))) {
        e.preventDefault()
        void actRef.current(() => editor.redo())
      } else if (e.key === 'Delete') {
        const current = selectedRef.current
        if (current.size > 0) void actRef.current(() => editor.run(new RemoveTracksCommand([...current])))
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [editor])

  if (!playlist) {
    return <p className="hint">{uk.loading}</p>
  }

  function select(index: number, e: MouseEvent) {
    if (e.shiftKey && anchor !== null) {
      const [from, to] = anchor < index ? [anchor, index] : [index, anchor]
      setSelected(new Set(Array.from({ length: to - from + 1 }, (_, i) => from + i)))
      return
    }
    setAnchor(index)
    if (e.ctrlKey || e.metaKey) {
      const next = new Set(selected)
      if (next.has(index)) next.delete(index)
      else next.add(index)
      setSelected(next)
    } else {
      setSelected(new Set([index]))
    }
  }

  function onDrop(index: number, e: DragEvent) {
    e.preventDefault()
    const from = Number(e.dataTransfer.getData(ROW_TYPE))
    if (Number.isInteger(from) && from !== index) {
      void act(() => editor.run(new MoveTrackCommand(from, index)))
    }
  }

  async function exportM3u() {
    if (!playlist) return
    const content = await services.api.playlists.exportM3u(playlist.id)
    if (await services.bridge.saveFile({ defaultName: `${playlist.title}.m3u`, content })) {
      services.store.getState().notify(uk.playlists.exported)
    }
  }

  async function removePlaylist() {
    if (!playlist || !window.confirm(uk.playlists.confirmRemove(playlist.title))) return
    if (await services.playlists.remove(playlist.id, playlist.title)) {
      services.store.getState().forget({ name: 'playlist', id: playlist.id })
    }
  }

  return (
    <section className="page">
      <header className="playlist-head">
        {renaming ? (
          <TitleEditor
            initial={playlist.title}
            onDone={(title) => {
              setRenaming(false)
              if (title && title !== playlist.title) void act(() => editor.run(new RenamePlaylistCommand(title)))
            }}
          />
        ) : (
          <h1 className="playlist-head__title" onClick={() => setRenaming(true)} title={uk.playlistCommands.rename}>
            {playlist.title}
          </h1>
        )}
        {playlist.description && <p className="bio">{playlist.description}</p>}
        <p className="hint">
          {uk.playlists.tracksCount(playlist.items.length)}, {formatDuration(playlist.totalDurationSec)}
        </p>
        <div className="toolbar">
          <button className="button button--primary" disabled={items.length === 0} onClick={() => playFrom(0)}>
            {uk.playlists.play}
          </button>
          <button className="button" disabled={!canUndo || busy} onClick={() => void act(() => editor.undo())}>
            {uk.playlists.undo}
          </button>
          <button className="button" disabled={!canRedo || busy} onClick={() => void act(() => editor.redo())}>
            {uk.playlists.redo}
          </button>
          <button
            className="button"
            disabled={!isModified || busy}
            onClick={() => void act(() => editor.restoreInitial())}
          >
            {uk.playlistCommands.restore}
          </button>
          <button className="button button--quiet" onClick={() => void exportM3u()}>
            {uk.playlists.exportM3u}
          </button>
          <button className="button button--quiet button--danger" onClick={() => void removePlaylist()}>
            {uk.playlists.remove}
          </button>
        </div>
        {items.length > 1 && <p className="hint">{uk.playlists.dragHint}</p>}
      </header>
      {items.length === 0 ? (
        <p className="empty">{uk.playlists.empty}</p>
      ) : (
        <TrackList
          items={items}
          onPlay={playFrom}
          unavailable={missing}
          playingTrackId={playingId}
          rowProps={(index) => ({
            draggable: true,
            'data-selected': selected.has(index),
            onClick: (e) => select(index, e),
            onDragStart: (e) => {
              e.dataTransfer.setData(ROW_TYPE, String(index))
              const item = playlist?.items[index]
              if (item) setDraggedTracks(e.dataTransfer, [sourceOf(item)])
              // "move" inside this list, "copy" onto another playlist in the sidebar
              e.dataTransfer.effectAllowed = 'copyMove'
            },
            onDragOver: (e) => e.preventDefault(),
            onDrop: (e) => onDrop(index, e)
          })}
          trailing={(_item, index) => (
            <button
              className="icon-button"
              aria-label={uk.playlists.removeTrack}
              disabled={busy}
              onClick={(e) => {
                e.stopPropagation()
                void act(() => editor.run(new RemoveTracksCommand([index])))
              }}
            >
              ×
            </button>
          )}
        />
      )}
    </section>
  )
}

function TitleEditor({ initial, onDone }: { initial: string; onDone(title: string | null): void }) {
  const [value, setValue] = useState(initial)
  return (
    <input
      className="input playlist-head__input"
      aria-label={uk.playlists.title}
      autoFocus
      maxLength={100}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onDone(value.trim() || null)
        if (e.key === 'Escape') onDone(null)
      }}
      onBlur={() => onDone(value.trim() || null)}
    />
  )
}
