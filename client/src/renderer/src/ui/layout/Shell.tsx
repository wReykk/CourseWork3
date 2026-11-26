import type { ReactNode } from 'react'
import { useAppState } from '@renderer/store/services'
import { uk } from '../strings'
import { Sidebar } from './Sidebar'

/**
 * The main window: sidebar on the left, the current page in the middle, the player bar at the bottom.
 * Pages and the player bar are filled in by later tasks through `pages` and `playerBar`.
 */
export function Shell({
  pages = {},
  playerBar,
  playlists,
  drawer
}: {
  pages?: Partial<Record<string, (id?: string) => ReactNode>>
  playerBar?: ReactNode
  playlists?: ReactNode
  drawer?: ReactNode
}) {
  const route = useAppState((s) => s.route)
  const page = pages[route.name]
  return (
    <div className="shell">
      <Sidebar playlists={playlists} />
      <main className="content">{page ? page(route.id) : <p className="empty">{uk.comingSoon}</p>}</main>
      {drawer}
      <footer className="player-slot">{playerBar}</footer>
    </div>
  )
}
