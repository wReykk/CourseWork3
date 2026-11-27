import type { ReactNode } from 'react'
import { useServices } from '@renderer/store/services'
import { AlbumPage, ArtistPage } from './catalog/AlbumPage'
import { HomePage } from './catalog/HomePage'
import { SearchPage } from './catalog/SearchPage'
import { HistoryPage, LikesPage, LocalFilesPage } from './library/LibraryPages'
import { useModel } from './common/hooks'
import { Shell } from './layout/Shell'
import { PlaylistPage } from './playlists/PlaylistPage'
import { PlaylistSidebarList } from './playlists/PlaylistSidebarList'
import type { TrackListProps } from './tracks/TrackList'

export type PlaylistProps = Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'>

/** Which component shows which route; `playlistProps` lets catalog lists add tracks to playlists (Task 12). */
export function createPages(playlistProps?: PlaylistProps): Record<string, (id?: string) => ReactNode> {
  return {
    home: () => <HomePage playlistProps={playlistProps} />,
    search: () => <SearchPage playlistProps={playlistProps} />,
    likes: () => <LikesPage playlistProps={playlistProps} />,
    history: () => <HistoryPage playlistProps={playlistProps} />,
    local: () => <LocalFilesPage />,
    album: (id) => (id ? <AlbumPage key={id} id={id} playlistProps={playlistProps} /> : null),
    artist: (id) => (id ? <ArtistPage key={id} id={id} playlistProps={playlistProps} /> : null),
    playlist: (id) => (id ? <PlaylistPage key={id} id={id} /> : null)
  }
}

/** The main window with every page wired to the services (playlist targets for "Додати до плейлиста"). */
export function MainWindow() {
  const { playlists } = useServices()
  const targets = useModel(
    (cb) => playlists.onChange(cb),
    () => playlists.summaries
  )
  const pages = createPages({
    playlistTargets: targets.map((p) => ({ id: p.id, title: p.title })),
    onAddToPlaylist: (playlistId, trackIds) => void playlists.addTracks(playlistId, trackIds)
  })
  return <Shell pages={pages} playlists={<PlaylistSidebarList />} />
}
