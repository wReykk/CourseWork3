import { useMemo, useState, type ReactNode } from 'react'
import { createPlayerCommands } from '@renderer/playback/commands'
import { useServices } from '@renderer/store/services'
import { AdminPage } from './admin/AdminPage'
import { AlbumPage, ArtistPage } from './catalog/AlbumPage'
import { GenrePage } from './catalog/GenrePage'
import { HomePage } from './catalog/HomePage'
import { SearchPage } from './catalog/SearchPage'
import { HistoryPage, LikesPage, LocalFilesPage } from './library/LibraryPages'
import { useModel } from './common/hooks'
import { EqualizerPanel } from './equalizer/EqualizerPanel'
import { Shell } from './layout/Shell'
import { PlayerBar } from './player/PlayerBar'
import { QueuePanel } from './player/QueuePanel'
import { useHotkeys } from './player/useHotkeys'
import { PlaylistPage } from './playlists/PlaylistPage'
import { PlaylistSidebarList } from './playlists/PlaylistSidebarList'
import type { TrackListProps } from './tracks/TrackList'

export type PlaylistProps = Pick<TrackListProps, 'playlistTargets' | 'onAddToPlaylist'>

/** Which component shows which route; `playlistProps` lets catalog lists add tracks to playlists (Task 12). */
export function createPages(playlistProps?: PlaylistProps): Record<string, (id?: string) => ReactNode> {
  return {
    home: () => <HomePage />,
    search: () => <SearchPage playlistProps={playlistProps} />,
    likes: () => <LikesPage playlistProps={playlistProps} />,
    history: () => <HistoryPage playlistProps={playlistProps} />,
    local: () => <LocalFilesPage playlistProps={playlistProps} />,
    genre: (id) => (id ? <GenrePage key={id} id={id} playlistProps={playlistProps} /> : null),
    album: (id) => (id ? <AlbumPage key={id} id={id} playlistProps={playlistProps} /> : null),
    artist: (id) => (id ? <ArtistPage key={id} id={id} playlistProps={playlistProps} /> : null),
    playlist: (id) => (id ? <PlaylistPage key={id} id={id} /> : null),
    admin: () => <AdminPage />
  }
}

/** The main window with every page wired to the services (playlist targets for "Додати до плейлиста"). */
export function MainWindow() {
  const { playlists, player, bridge } = useServices()
  const [drawer, setDrawer] = useState<'queue' | 'eq' | null>(null)
  const commands = useMemo(() => createPlayerCommands(player), [player])
  useHotkeys(commands, bridge.onMediaKey)
  const targets = useModel(
    (cb) => playlists.onChange(cb),
    () => playlists.summaries
  )
  const pages = createPages({
    playlistTargets: targets.map((p) => ({ id: p.id, title: p.title })),
    onAddToPlaylist: (playlistId, sources) => void playlists.addTracks(playlistId, sources)
  })
  const toggle = (which: 'queue' | 'eq') => setDrawer((d) => (d === which ? null : which))
  return (
    <Shell
      pages={pages}
      playlists={<PlaylistSidebarList />}
      playerBar={<PlayerBar onToggleQueue={() => toggle('queue')} onToggleEq={() => toggle('eq')} />}
      drawer={
        drawer === 'eq' ? (
          <EqualizerPanel onClose={() => setDrawer(null)} />
        ) : drawer === 'queue' ? (
          <QueuePanel onClose={() => setDrawer(null)} />
        ) : null
      }
    />
  )
}
