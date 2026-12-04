import type { ReactNode } from 'react'
import type { Route } from '@renderer/store/appStore'
import { useAppState } from '@renderer/store/services'
import { ThemeToggle } from '../common/ThemeToggle'
import { uk } from '../strings'

type NavName = Route['name']

const ONLINE_NAV: NavName[] = ['home', 'search', 'likes', 'history', 'local']

/** Left column: where to go, the user's playlists (Task 12), who is signed in. */
export function Sidebar({ playlists }: { playlists?: ReactNode }) {
  const mode = useAppState((s) => s.mode)
  const user = useAppState((s) => s.user)
  const route = useAppState((s) => s.route)
  const navigate = useAppState((s) => s.navigate)
  const logout = useAppState((s) => s.logout)
  const setMode = useAppState((s) => s.setMode)

  const items: NavName[] = mode === 'online' ? [...ONLINE_NAV] : ['local']
  if (mode === 'online' && user?.role === 'ADMIN') {
    items.push('admin')
  }

  return (
    <nav className="sidebar" aria-label={uk.appName}>
      <p className="sidebar__brand">{uk.appName}</p>
      <ul className="sidebar__nav">
        {items.map((name) => (
          <li key={name}>
            <button
              className={route.name === name ? 'nav-item nav-item--active' : 'nav-item'}
              aria-current={route.name === name ? 'page' : undefined}
              onClick={() => navigate({ name })}
            >
              {uk.nav[name as keyof typeof uk.nav]}
            </button>
          </li>
        ))}
      </ul>
      {mode === 'online' && playlists}
      <div className="sidebar__footer">
        {mode === 'online' && user ? (
          <>
            <p className="sidebar__user">{user.username}</p>
            <button className="button button--quiet" onClick={() => void logout()}>
              {uk.nav.logout}
            </button>
          </>
        ) : (
          <>
            <p className="sidebar__user">{uk.nav.offlineBadge}</p>
            <button className="button button--quiet" onClick={() => setMode('auth')}>
              {uk.nav.signIn}
            </button>
          </>
        )}
        <ThemeToggle />
      </div>
    </nav>
  )
}
