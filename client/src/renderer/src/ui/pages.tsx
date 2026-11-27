import type { ReactNode } from 'react'
import { AlbumPage, ArtistPage } from './catalog/AlbumPage'
import { HomePage } from './catalog/HomePage'
import { SearchPage } from './catalog/SearchPage'
import { HistoryPage, LikesPage, LocalFilesPage } from './library/LibraryPages'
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
    artist: (id) => (id ? <ArtistPage key={id} id={id} playlistProps={playlistProps} /> : null)
  }
}
