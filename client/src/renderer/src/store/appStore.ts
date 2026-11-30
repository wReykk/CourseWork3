import { createStore, type StoreApi } from 'zustand/vanilla'
import type { UserDto } from '@renderer/api/types'

export type Mode = 'loading' | 'auth' | 'online' | 'offline'
export type Theme = 'light' | 'dark'

/** Screens of the one-window app (no router: the store holds where we are). */
export interface Route {
  name: 'home' | 'search' | 'likes' | 'history' | 'local' | 'album' | 'artist' | 'playlist' | 'admin'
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
  toasts: Toast[]
  theme: Theme
  /** The last attempt to reach the server failed (the login page then offers offline mode). */
  serverDown: boolean

  signedIn(user: UserDto): void
  setMode(mode: Mode): void
  goOffline(): void
  setServerDown(down: boolean): void
  navigate(route: Route): void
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

/** App-wide UI state (zustand). Logic lives in the services; the store only remembers what the screen shows. */
export function createAppStore(deps: AppStoreDeps): AppStore {
  let toastSeq = 0
  return createStore<AppState>()((set, get) => ({
    mode: 'loading',
    user: null,
    route: { name: 'home' },
    toasts: [],
    theme: 'light',
    serverDown: false,

    signedIn: (user) => set({ user, mode: 'online', serverDown: false, route: { name: 'home' } }),
    setMode: (mode) => set({ mode }),
    goOffline: () => set({ mode: 'offline', user: null, route: { name: 'local' } }),
    setServerDown: (serverDown) => set({ serverDown }),
    navigate: (route) => set({ route }),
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
      set({ user: null, mode: 'auth', route: { name: 'home' } })
      await deps.session.logout()
    }
  }))
}
