import { useEffect, type ReactNode } from 'react'
import { useAppState } from '@renderer/store/services'
import { uk } from '../strings'
import { Sidebar } from './Sidebar'

/**
 * The main window: sidebar on the left, the current page in the middle, the player bar at the bottom.
 * Above the page — ← / → through the visited pages (also Alt+← / Alt+→ and the mouse side buttons).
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
      <main className="content">
        <HistoryNav />
        {page ? page(route.id) : <p className="empty">{uk.comingSoon}</p>}
      </main>
      {drawer}
      <footer className="player-slot">{playerBar}</footer>
    </div>
  )
}

/** Mouse buttons 3 and 4 are the side "back" / "forward" buttons. */
const MOUSE_BACK = 3
const MOUSE_FORWARD = 4

function HistoryNav() {
  const canGoBack = useAppState((s) => s.canGoBack)
  const canGoForward = useAppState((s) => s.canGoForward)
  const goBack = useAppState((s) => s.goBack)
  const goForward = useAppState((s) => s.goForward)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!e.altKey || e.ctrlKey || e.metaKey) return
      if (e.code === 'ArrowLeft') goBack()
      else if (e.code === 'ArrowRight') goForward()
      else return
      e.preventDefault()
    }
    const onMouse = (e: MouseEvent) => {
      if (e.button === MOUSE_BACK) goBack()
      else if (e.button === MOUSE_FORWARD) goForward()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('mouseup', onMouse)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('mouseup', onMouse)
    }
  }, [goBack, goForward])

  return (
    <div className="history-nav">
      <button
        className="history-nav__button"
        aria-label={uk.nav.back}
        title={`${uk.nav.back} (Alt+←)`}
        disabled={!canGoBack}
        onClick={goBack}
      >
        <Chevron d="M15 5l-7 7 7 7" />
      </button>
      <button
        className="history-nav__button"
        aria-label={uk.nav.forward}
        title={`${uk.nav.forward} (Alt+→)`}
        disabled={!canGoForward}
        onClick={goForward}
      >
        <Chevron d="M9 5l7 7-7 7" />
      </button>
    </div>
  )
}

function Chevron({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path d={d} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
