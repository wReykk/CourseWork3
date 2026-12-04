import { describe, expect, it, vi } from 'vitest'
import { PlaybackQueue } from '@renderer/playback/PlaybackQueue'
import { PlayerController } from '@renderer/playback/PlayerController'
import { FakeFacade, catalogItem, localItem } from '@renderer/playback/testing'
import { createAppStore } from './appStore'

const USER = { id: 'u1', username: 'Слухач', email: 'l@test.com', role: 'LISTENER' as const }

function setup() {
  const facade = new FakeFacade()
  const queue = new PlaybackQueue()
  const player = new PlayerController({ facade, queue, recordListen: async () => {}, notify: () => {} })
  const session = { logout: vi.fn(async () => {}) }
  const saveTheme = vi.fn(async () => {})
  const store = createAppStore({ session, player, saveTheme })
  store.getState().signedIn(USER)
  return { facade, queue, player, session, saveTheme, store }
}

describe('appStore', () => {
  it('logout returns to auth and stops playback of catalog items', async () => {
    const { facade, player, session, store } = setup()
    await player.playList([catalogItem('a'), localItem('l')], 0)

    await store.getState().logout()

    expect(session.logout).toHaveBeenCalled()
    expect(store.getState()).toMatchObject({ mode: 'auth', user: null })
    expect(facade.playing).toBe(false)
    expect(player.state.current).toBeNull()
  })

  it('a local track keeps playing after logout, catalog tracks leave the queue', async () => {
    const { facade, player, queue, store } = setup()
    const local = localItem('l')
    await player.playList([catalogItem('a'), local, catalogItem('b')], 1)

    await store.getState().logout()

    expect(facade.playing).toBe(true)
    expect(player.state.current?.item).toBe(local)
    expect(queue.list.map((e) => e.item)).toEqual([local])
  })

  it('a normal logout is already in auth mode when the session forgets the user', async () => {
    const { store, session } = setup()
    let modeDuringLogout: string | null = null
    session.logout.mockImplementation(async () => {
      modeDuringLogout = store.getState().mode
    })

    await store.getState().logout()

    // Session listeners treat "user gone while online" as an expired session; a normal logout must not look like one.
    expect(modeDuringLogout).toBe('auth')
  })

  it('navigate, toasts and theme', async () => {
    const { store, saveTheme } = setup()

    store.getState().navigate({ name: 'album', id: 'al1' })
    const id = store.getState().notify('Привіт')
    store.getState().setTheme('dark')

    expect(store.getState().route).toEqual({ name: 'album', id: 'al1' })
    expect(store.getState().toasts).toEqual([{ id, message: 'Привіт', kind: 'info' }])
    expect(store.getState().theme).toBe('dark')
    expect(saveTheme).toHaveBeenCalledWith('dark')

    store.getState().dismiss(id)
    expect(store.getState().toasts).toEqual([])
  })

  it('offline mode starts on local files', () => {
    const { store } = setup()

    store.getState().goOffline()

    expect(store.getState()).toMatchObject({ mode: 'offline', route: { name: 'local' } })
  })
  describe('history (← / →)', () => {
    it('back returns to the previous page, forward goes there again', () => {
      const { store } = setup()
      store.getState().navigate({ name: 'search' })
      store.getState().navigate({ name: 'album', id: 'al1' })

      store.getState().goBack()
      expect(store.getState().route).toEqual({ name: 'search' })
      store.getState().goBack()
      expect(store.getState().route).toEqual({ name: 'home' })
      expect(store.getState().canGoBack).toBe(false)

      store.getState().goForward()
      store.getState().goForward()
      expect(store.getState().route).toEqual({ name: 'album', id: 'al1' })
      expect(store.getState().canGoForward).toBe(false)
    })

    it('a new navigation after going back drops the forward pages', () => {
      const { store } = setup()
      store.getState().navigate({ name: 'search' })
      store.getState().goBack()

      store.getState().navigate({ name: 'likes' })

      expect(store.getState().canGoForward).toBe(false)
      store.getState().goBack()
      expect(store.getState().route).toEqual({ name: 'home' })
    })

    it('going to the page already shown adds nothing to the history', () => {
      const { store } = setup()
      store.getState().navigate({ name: 'home' })

      expect(store.getState().canGoBack).toBe(false)
    })

    it('back and forward at the ends of the history do nothing', () => {
      const { store } = setup()
      store.getState().goBack()
      store.getState().goForward()

      expect(store.getState().route).toEqual({ name: 'home' })
    })

    it('forgetting the shown page (a deleted playlist) returns to the previous one and drops it from the history', () => {
      const { store } = setup()
      store.getState().navigate({ name: 'search' })
      store.getState().navigate({ name: 'playlist', id: 'p1' })
      store.getState().navigate({ name: 'search' })
      store.getState().navigate({ name: 'playlist', id: 'p1' })

      store.getState().forget({ name: 'playlist', id: 'p1' })

      expect(store.getState().route).toEqual({ name: 'search' })
      store.getState().goBack()
      expect(store.getState().route).toEqual({ name: 'home' })
      store.getState().goForward()
      store.getState().goForward()
      expect(store.getState().route).toEqual({ name: 'search' })
      expect(store.getState().canGoForward).toBe(false)
    })

    it('sign-in, offline mode and logout start a fresh history', async () => {
      const { store } = setup()
      store.getState().navigate({ name: 'search' })
      store.getState().goOffline()
      expect(store.getState().canGoBack).toBe(false)

      store.getState().signedIn(USER)
      store.getState().navigate({ name: 'search' })
      await store.getState().logout()
      expect(store.getState().canGoBack).toBe(false)
    })
  })
})
