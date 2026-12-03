import { useCallback, useState, type ReactNode } from 'react'
import { ApiError } from '@renderer/api/errors'
import { itemArtist, type PlayableItem } from '@renderer/audio/types'
import { useServices, type Services } from '@renderer/store/services'
import type { LocalTrack } from '@shared/types'
import { formatDuration } from '../common/format'
import { useModel } from '../common/hooks'
import { uk } from '../strings'
import { sourceOfPlayable, type ItemSource } from '@renderer/playlists/itemSource'
import { setDraggedTracks } from './dragTracks'
import { TrackContextMenu, type PlaylistTarget } from './TrackContextMenu'
import { TrackInfo } from './TrackInfo'

export interface TrackListProps {
  items: PlayableItem[]
  /** Double click / Enter on row `index`: play the whole list from it. */
  onPlay(index: number): void
  playlistTargets?: PlaylistTarget[]
  /** Catalog tracks and local files alike, as item sources. */
  onAddToPlaylist?(playlistId: string, sources: ItemSource[]): void
  /** Extra cell at the row end (e.g. "played at" in history, a remove button in a playlist). */
  trailing?: (item: PlayableItem, index: number) => ReactNode
  /** Row attributes for drag and drop and selection in a playlist (Task 12). */
  rowProps?: (index: number) => React.HTMLAttributes<HTMLDivElement> & { 'data-selected'?: boolean }
  /** The key of the playing entry's item, to mark the row. */
  playingTrackId?: string | null
  /** Rows that cannot be played here (a playlist's local file missing on this computer). */
  unavailable?(index: number): boolean
  /** Context menu of local files: "Редагувати відомості" and "Прибрати з бібліотеки". */
  onEditLocal?(track: LocalTrack): void
  onRemoveLocal?(track: LocalTrack): void
}

/** A table of tracks: №, title with artists, album, format, duration, like. */
export function TrackList({
  items,
  onPlay,
  playlistTargets,
  onAddToPlaylist,
  trailing,
  rowProps,
  playingTrackId,
  onEditLocal,
  onRemoveLocal,
  unavailable
}: TrackListProps) {
  const services = useServices()
  const [menu, setMenu] = useState<{ index: number; x: number; y: number } | null>(null)
  const [info, setInfo] = useState<PlayableItem | null>(null)
  const [likes, setLikes] = useState<Record<string, boolean>>({})
  const closeMenu = useCallback(() => setMenu(null), [])
  const player = services.player as Services['player'] | undefined
  const subscribe = useCallback((cb: () => void) => player?.onChange(cb) ?? (() => {}), [player])
  const playerPlaying = useModel(subscribe, () => player?.state.playing ?? false)

  if (items.length === 0) {
    return <p className="empty">{uk.tracks.empty}</p>
  }

  const isLiked = (item: PlayableItem) =>
    item.kind === 'CATALOG' ? (likes[item.track.id] ?? item.track.liked) : false

  async function toggleLike(item: PlayableItem) {
    if (item.kind !== 'CATALOG') return
    const id = item.track.id
    const next = !isLiked(item)
    setLikes((l) => ({ ...l, [id]: next }))
    try {
      await (next ? services.api.me.like(id) : services.api.me.unlike(id))
    } catch (e) {
      setLikes((l) => ({ ...l, [id]: !next }))
      services.store.getState().notify(e instanceof ApiError ? e.message : String(e), 'error')
    }
  }

  const menuItem = menu ? items[menu.index] : undefined

  return (
    <>
      <div className="tracks" role="grid" aria-rowcount={items.length}>
        <div className="tracks__head" role="row">
          <span role="columnheader">{uk.tracks.number}</span>
          <span role="columnheader">{uk.tracks.title}</span>
          <span role="columnheader">{uk.tracks.album}</span>
          <span role="columnheader">{uk.tracks.format}</span>
          <span role="columnheader" className="tracks__num">
            {uk.tracks.duration}
          </span>
          <span role="columnheader" />
        </div>
        {items.map((item, index) => {
          const extra = rowProps?.(index) ?? {}
          const playing = item.kind === 'CATALOG' ? item.track.id === playingTrackId : item.track.path === playingTrackId
          const missing = unavailable?.(index) ?? false
          const format = item.kind === 'CATALOG' ? item.track.files[0]?.format : item.track.format
          const album = item.kind === 'CATALOG' ? item.track.album : null
          return (
            <div
              key={`${index}-${item.kind === 'CATALOG' ? item.track.id : item.track.path}`}
              role="row"
              tabIndex={0}
              // A row can be dragged onto a playlist in the sidebar (a playlist page adds its own reordering).
              draggable
              onDragStart={(e) => {
                setDraggedTracks(e.dataTransfer, [sourceOfPlayable(item)])
                e.dataTransfer.effectAllowed = 'copy'
              }}
              title={missing ? uk.playlists.fileMissing : undefined}
              {...extra}
              className={[
                'tracks__row',
                playing ? 'tracks__row--playing' : '',
                missing ? 'tracks__row--unavailable' : '',
                extra.className ?? ''
              ]
                .filter(Boolean)
                .join(' ')}
              onDoubleClick={() => !missing && onPlay(index)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !missing) onPlay(index)
                extra.onKeyDown?.(e)
              }}
              onContextMenu={(e) => {
                e.preventDefault()
                setMenu({ index, x: e.clientX, y: e.clientY })
              }}
            >
              <span className="tracks__index">
                <span className="tracks__number">{index + 1}</span>
                <PlayButton
                  disabled={missing}
                  current={playing}
                  playing={playing && playerPlaying}
                  title={item.track.title}
                  onClick={() => (playing && player ? void player.playPause() : onPlay(index))}
                />
              </span>
              <span className="tracks__title">
                <span className="tracks__name">{item.track.title}</span>
                <span className="tracks__artist">{itemArtist(item)}</span>
              </span>
              <span className="tracks__album">
                {album ? (
                  <button className="link-button" onClick={() => services.store.getState().navigate({ name: 'album', id: album.id })}>
                    {album.title}
                  </button>
                ) : item.kind === 'LOCAL' ? (
                  item.track.album
                ) : null}
              </span>
              <span className="tracks__format">{format}</span>
              <span className="tracks__num">{formatDuration(item.track.durationSec)}</span>
              <span className="tracks__end">
                {item.kind === 'CATALOG' && (
                  <button
                    className={isLiked(item) ? 'like like--on' : 'like'}
                    aria-label={isLiked(item) ? uk.tracks.unlike : uk.tracks.like}
                    aria-pressed={isLiked(item)}
                    onClick={() => void toggleLike(item)}
                  >
                    {isLiked(item) ? '♥' : '♡'}
                  </button>
                )}
                {trailing?.(item, index)}
              </span>
            </div>
          )
        })}
      </div>
      {menu && menuItem && (
        <TrackContextMenu
          item={menuItem}
          x={menu.x}
          y={menu.y}
          onClose={closeMenu}
          actions={{
            play: () => onPlay(menu.index),
            playNext: () => services.queue.playNext([menuItem]),
            addToQueue: () => services.queue.addToQueue([menuItem]),
            liked: isLiked(menuItem),
            toggleLike: () => void toggleLike(menuItem),
            showInfo: () => setInfo(menuItem),
            playlistTargets,
            addToPlaylist: onAddToPlaylist
              ? (playlistId) => onAddToPlaylist(playlistId, [sourceOfPlayable(menuItem)])
              : undefined,
            editLocal: menuItem.kind === 'LOCAL' && onEditLocal ? () => onEditLocal(menuItem.track) : undefined,
            removeLocal: menuItem.kind === 'LOCAL' && onRemoveLocal ? () => onRemoveLocal(menuItem.track) : undefined
          }}
        />
      )}
      {info && <TrackInfo item={info} onClose={() => setInfo(null)} />}
    </>
  )
}

/**
 * One click instead of a double click: the row number turns into ▶ under the pointer (always shown on the
 * current row, where it pauses and resumes instead of starting over).
 */
function PlayButton({
  disabled,
  current,
  playing,
  title,
  onClick
}: {
  disabled: boolean
  current: boolean
  playing: boolean
  title: string
  onClick(): void
}) {
  return (
    <button
      className={current ? 'tracks__play tracks__play--current' : 'tracks__play'}
      aria-label={playing ? uk.player.pause : uk.tracks.playTrack(title)}
      title={playing ? uk.player.pause : uk.tracks.play}
      disabled={disabled}
      onClick={(e) => {
        e.stopPropagation()
        onClick()
      }}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
        <path d={playing ? 'M7 5h4v14H7zM13 5h4v14h-4z' : 'M8 5v14l11-7z'} fill="currentColor" />
      </svg>
    </button>
  )
}
