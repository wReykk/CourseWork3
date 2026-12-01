import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { PlayableItem } from '@renderer/audio/types'
import { uk } from '../strings'

/** Gap between the menu and the window edge, px. */
const EDGE = 8

export interface PlaylistTarget {
  id: string
  title: string
}

export interface TrackMenuActions {
  play(): void
  playNext(): void
  addToQueue(): void
  toggleLike?(): void
  liked?: boolean
  showInfo(): void
  playlistTargets?: PlaylistTarget[]
  addToPlaylist?(playlistId: string): void
  /** Local files only: rename inside the app / remove from "Локальні файли". */
  editLocal?(): void
  removeLocal?(): void
}

/**
 * Right-click menu of a track row. Catalog-only actions (playlists, likes) are absent for local files; editing
 * and removing from the library exist only for local files.
 */
export function TrackContextMenu({
  item,
  x,
  y,
  actions,
  onClose
}: {
  item: PlayableItem
  x: number
  y: number
  actions: TrackMenuActions
  onClose(): void
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [submenu, setSubmenu] = useState(false)
  const [position, setPosition] = useState({ left: x, top: y })
  const catalog = item.kind === 'CATALOG'

  // Opened near the window's right or bottom edge, the menu moves so that all of it stays visible.
  useLayoutEffect(() => {
    const menu = ref.current
    if (!menu) return
    const { width, height } = menu.getBoundingClientRect()
    setPosition({
      left: Math.max(EDGE, Math.min(x, window.innerWidth - width - EDGE)),
      top: Math.max(EDGE, Math.min(y, window.innerHeight - height - EDGE))
    })
  }, [x, y, submenu])

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const escape = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', escape)
    ref.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', escape)
    }
  }, [onClose])

  const run = (fn: () => void) => () => {
    fn()
    onClose()
  }

  return (
    <div ref={ref} className="menu" role="menu" style={position}>
      <MenuItem label={uk.tracks.play} onClick={run(actions.play)} />
      <MenuItem label={uk.tracks.playNext} onClick={run(actions.playNext)} />
      <MenuItem label={uk.tracks.addToQueue} onClick={run(actions.addToQueue)} />
      {catalog && actions.playlistTargets && actions.addToPlaylist && (
        <>
          <MenuItem label={uk.tracks.addToPlaylist} onClick={() => setSubmenu((v) => !v)} expanded={submenu} />
          {submenu && (
            <div className="menu__sub" role="group">
              {actions.playlistTargets.map((p) => (
                <MenuItem key={p.id} label={p.title} onClick={run(() => actions.addToPlaylist?.(p.id))} />
              ))}
            </div>
          )}
        </>
      )}
      {catalog && actions.toggleLike && (
        <MenuItem label={actions.liked ? uk.tracks.unlike : uk.tracks.like} onClick={run(actions.toggleLike)} />
      )}
      <MenuItem label={uk.tracks.fileInfo} onClick={run(actions.showInfo)} />
      {!catalog && actions.editLocal && <MenuItem label={uk.library.edit} onClick={run(actions.editLocal)} />}
      {!catalog && actions.removeLocal && <MenuItem label={uk.library.remove} onClick={run(actions.removeLocal)} />}
    </div>
  )
}

function MenuItem({ label, onClick, expanded }: { label: string; onClick(): void; expanded?: boolean }) {
  return (
    <button className="menu__item" role="menuitem" aria-expanded={expanded} onClick={onClick}>
      {label}
    </button>
  )
}
