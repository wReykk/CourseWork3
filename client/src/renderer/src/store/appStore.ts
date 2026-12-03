import { createStore, type StoreApi } from 'zustand/vanilla'
import type { UserDto } from '@renderer/api/types'

export type Mode = 'loading' | 'auth' | 'online' | 'offline'
export type Theme = 'light' | 'dark'

/** Screens of the one-window app (no router: the store holds where we are). */
export interface Route {
  name: 'home' | 'search' | 'likes' | 'history' | 'local' | 'genre' | 'album' | 'artist' | 'playlist' | 'admin'
  id?: string
}

export interface Toast {
  id: number
  message: string
  kind: 'info' | 'error'
}

export interface AppState {
  mode: Mode
  user: UserDto | null
  route: Route
  /** Pages behind the shown one (← in the header), oldest first. */
  backStack: Route[]
  /** Pages left by ← (→ in the header), nearest last. */
  forwardStack: Route[]
  canGoBack: boolean
  canGoForward: boolean
  toasts: Toast[]
  theme: Theme
  /** The last attempt to reach the server failed (the login page then offers offline mode). */
  serverDown: boolean

  signedIn(user: UserDto): void
  setMode(mode: Mode): void
  goOffline(): void
  setServerDown(down: boolean): void
  navigate(route: Route): void
  goBack(): void
  goForward(): void
  /** The page no longer exists (a deleted playlist): leave it if shown and remove it from the history. */
  forget(route: Route): void
  notify(message: string, kind?: Toast['kind']): number
  dismiss(id: number): void
  setTheme(theme: Theme): void
  logout(): Promise<void>
}

export interface AppStoreDeps {
  session: { logout(): Promise<void> }
  player: { dropCatalogItems(): void }
  saveTheme: (theme: Theme) => Promise<unknown>
}

export type AppStore = StoreApi<AppState>

const HISTORY_LIMIT = 50

function sameRoute(a: Route, b: Route): boolean {
  return a.name === b.name && a.id === b.id
}

/** Removes neighbours that show the same page (they appear once a page between them is forgotten). */
function squash(routes: Route[]): Route[] {
  return routes.reduce<Route[]>((kept, r) => {
    const last = kept.at(-1)
    return last && sameRoute(last, r) ? kept : [...kept, r]
  }, [])
}

type History = Pick<AppState, 'route' | 'backStack' | 'forwardStack' | 'canGoBack' | 'canGoForward'>

function history(route: Route, backStack: Route[] = [], forwardStack: Route[] = []): History {
  return { route, backStack, forwardStack, canGoBack: backStack.length > 0, canGoForward: forwardStack.length > 0 }
}

/** App-wide UI state (zustand). Logic lives in the services; the store only remembers what the screen shows. */
export function createAppStore(deps: AppStoreDeps): AppStore {
  let toastSeq = 0
  return createStore<AppState>()((set, get) => ({
    mode: 'loading',
    user: null,
    ...history({ name: 'home' }),
    toasts: [],
    theme: 'light',
    serverDown: false,

    signedIn: (user) => set({ user, mode: 'online', serverDown: false, ...history({ name: 'home' }) }),
    setMode: (mode) => set({ mode }),
    goOffline: () => set({ mode: 'offline', user: null, ...history({ name: 'local' }) }),
    setServerDown: (serverDown) => set({ serverDown }),
    navigate: (route) => {
      const { route: shown, backStack } = get()
      if (sameRoute(route, shown)) return
      set(history(route, [...backStack, shown].slice(-HISTORY_LIMIT)))
    },
    goBack: () => {
      const { route, backStack, forwardStack } = get()
      const target = backStack.at(-1)
      if (target) set(history(target, backStack.slice(0, -1), [...forwardStack, route]))
    },
    goForward: () => {
      const { route, backStack, forwardStack } = get()
      const target = forwardStack.at(-1)
      if (target) set(history(target, [...backStack, route], forwardStack.slice(0, -1)))
    },
    forget: (gone) => {
      const { route } = get()
      const keep = (routes: Route[]) => routes.filter((r) => !sameRoute(r, gone))
      let back = squash(keep(get().backStack))
      const forward = squash(keep(get().forwardStack))
      let shown = route
      if (sameRoute(route, gone)) {
        shown = back.at(-1) ?? { name: 'home' }
        back = back.slice(0, -1)
      }
      const next = forward.at(-1)
      set(history(shown, back, next && sameRoute(next, shown) ? forward.slice(0, -1) : forward))
    },
    notify: (message, kind = 'info') => {
      const id = ++toastSeq
      set({ toasts: [...get().toasts, { id, message, kind }] })
      return id
    },
    dismiss: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
    setTheme: (theme) => {
      set({ theme })
      void deps.saveTheme(theme).catch(() => undefined)
    },
    logout: async () => {
      deps.player.dropCatalogItems()
      // Leave 'online' first: a session that drops its user while online is taken for an expired one.
      set({ user: null, mode: 'auth', ...history({ name: 'home' }) })
      await deps.session.logout()
    }
  }))
}
