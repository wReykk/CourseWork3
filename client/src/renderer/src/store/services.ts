import { createContext, useContext } from 'react'
import { useStore } from 'zustand'
import { ApiError } from '@renderer/api/errors'
import { createApi, type Api } from '@renderer/api/endpoints'
import { HttpClient } from '@renderer/api/http'
import { Session } from '@renderer/api/session'
import type { QueueItemDto } from '@renderer/api/types'
import { AudioFacade } from '@renderer/audio/AudioFacade'
import { resolveSource } from '@renderer/audio/sources'
import type { PlayableItem } from '@renderer/audio/types'
import { EqualizerModel } from '@renderer/equalizer/EqualizerModel'
import { PresetStore } from '@renderer/equalizer/presets'
import { LocalLibrary } from '@renderer/library/localLibrary'
import { PlaylistEditor } from '@renderer/playlists/PlaylistEditor'
import { PlaylistLibrary } from '@renderer/playlists/PlaylistLibrary'
import { PlaybackQueue } from '@renderer/playback/PlaybackQueue'
import { PlayerController } from '@renderer/playback/PlayerController'
import { fromSnapshot } from '@renderer/playback/PlayerMemento'
import { PlayerStateSync } from '@renderer/playback/playerStateSync'
import { uk } from '@renderer/ui/strings'
import type { ResonanceBridge } from '@shared/bridge'
import { createAppStore, type AppState, type AppStore } from './appStore'

/** One instance of every long-lived object of the app, shared with React through ServicesContext. */
export interface Services {
  bridge: ResonanceBridge
  store: AppStore
  session: Session
  http: HttpClient
  api: Api
  facade: AudioFacade
  queue: PlaybackQueue
  player: PlayerController
  sync: PlayerStateSync
  eq: EqualizerModel
  presets: PresetStore
  local: LocalLibrary
  /** The one playlist editor (the open playlist page). */
  editor: PlaylistEditor
  playlists: PlaylistLibrary
  serverUrl(): string
  setServerUrl(url: string): Promise<void>
  /** Startup: settings, session, restored player state, autosave. Safe to call twice. */
  start(): Promise<void>
  /** After login or registration: restore the user's player state if nothing plays yet. */
  afterSignIn(): Promise<void>
  /** A saved queue item → something playable, or null when it no longer exists. */
  resolveQueueItem(dto: QueueItemDto): Promise<PlayableItem | null>
}

/** How long the player waits for the server before taking a failed stream for a stopped server. */
const SERVER_CHECK_MS = 3000

export function createServices(bridge: ResonanceBridge = window.resonance): Services {
  let serverUrl = 'http://localhost:8080'
  const baseUrl = () => serverUrl

  const session = new Session({ baseUrl, storage: bridge.session })
  const http = new HttpClient({ baseUrl, session })
  const api = createApi(http)
  const facade = new AudioFacade({
    audio: new Audio(),
    createContext: () => new AudioContext(),
    resolveSource: (item) => resolveSource(item, session, baseUrl())
  })
  const queue = new PlaybackQueue()
  // The store is created below; the player reports errors through it.
  let store: AppStore | null = null
  const player = new PlayerController({
    facade,
    queue,
    recordListen: (trackId, sec) => api.me.recordListen(trackId, sec),
    notify: (message) => store?.getState().notify(message, 'error'),
    serverReachable: () =>
      fetch(`${baseUrl()}/api/genres`, { signal: AbortSignal.timeout(SERVER_CHECK_MS) }).then(
        (r) => r.ok,
        () => false
      )
  })
  store = createAppStore({ session, player, saveTheme: (theme) => bridge.config.update({ theme }) })
  const eq = new EqualizerModel()
  const sync = new PlayerStateSync({
    controller: player,
    eq: () => eq.toState(),
    file: bridge.state,
    server: api.playerState,
    loggedIn: () => session.user !== null
  })
  const presets = new PresetStore(api.eq, bridge.config)
  const notifyError = (message: string) => store?.getState().notify(message, 'error')
  const editor = new PlaylistEditor(api.playlists, notifyError)
  const playlists = new PlaylistLibrary(api.playlists, editor, (message, kind) => store?.getState().notify(message, kind))
  const notify = (message: string, kind?: 'info' | 'error') => store?.getState().notify(message, kind)
  const local = new LocalLibrary(bridge.local, notify, bridge.config)
  // A local track renamed in the library gets its new name in the player bar and the queue right away.
  local.onChange(() => player.updateLocalTracks((path) => local.find(path)))

  const resolveQueueItem = async (dto: QueueItemDto): Promise<PlayableItem | null> => {
    if (dto.kind === 'LOCAL') {
      if (!dto.localPath) return null
      const scanned = await bridge.local.scan([dto.localPath])
      const track = scanned.tracks[0]
      return track ? { kind: 'LOCAL', track: await local.apply(track) } : null
    }
    if (!dto.trackId || !session.user) return null
    try {
      return { kind: 'CATALOG', track: await api.catalog.track(dto.trackId) }
    } catch {
      return null
    }
  }

  const restorePlayer = async () => {
    const snapshot = await sync.loadInitial()
    if (snapshot) {
      eq.loadState(snapshot.eq)
      await player.restore(fromSnapshot(snapshot), resolveQueueItem)
    }
  }

  let started: Promise<void> | null = null
  const appStore = store

  const services: Services = {
    bridge,
    store: appStore,
    session,
    http,
    api,
    facade,
    queue,
    player,
    sync,
    eq,
    presets,
    local,
    editor,
    playlists,
    serverUrl: baseUrl,
    async setServerUrl(url) {
      serverUrl = url.trim().replace(/\/+$/, '')
      await bridge.config.update({ serverUrl })
    },
    start() {
      started ??= (async () => {
        const config = await bridge.config.get()
        serverUrl = config.serverUrl
        appStore.setState({ theme: config.theme })
        eq.onChange((s) => facade.setEqualizer(s))
        facade.setEqualizer(eq.settings)
        session.onChange(() => onSessionChange(appStore.getState()))
        try {
          if (await session.restore()) {
            appStore.getState().signedIn(session.user!)
          } else {
            appStore.getState().setMode('auth')
          }
        } catch (e) {
          appStore.getState().setServerDown(e instanceof ApiError && e.code === 'NETWORK')
          appStore.getState().setMode('auth')
        }
        // Each account has its own local library: signed in → that account's, offline → the last account's.
        const openLibrary = (state: AppState) =>
          void (state.mode === 'offline' ? local.openLast() : local.open(state.user?.id ?? null)).catch(() => undefined)
        appStore.subscribe((state, prev) => {
          if (state.user?.id !== prev.user?.id || (state.mode === 'offline') !== (prev.mode === 'offline')) {
            openLibrary(state)
          }
        })
        openLibrary(appStore.getState())
        await restorePlayer().catch(() => undefined)
        sync.start()
        bridge.onBeforeQuit(() => sync.flush())
      })()
      return started
    },
    async afterSignIn() {
      if (!player.state.current) {
        await restorePlayer().catch(() => undefined)
      }
    },
    resolveQueueItem
  }

  /** The refresh token stopped working mid-session (expired, account blocked): back to the login page. */
  function onSessionChange(state: AppState) {
    if (!session.user && state.mode === 'online') {
      player.dropCatalogItems()
      state.setMode('auth')
      state.notify(uk.sessionExpired, 'error')
    }
  }

  return services
}

export const ServicesContext = createContext<Services | null>(null)

export function useServices(): Services {
  const services = useContext(ServicesContext)
  if (!services) {
    throw new Error('ServicesContext is missing')
  }
  return services
}

/** Reads part of the app store and re-renders when it changes. */
export function useAppState<T>(selector: (s: AppState) => T): T {
  return useStore(useServices().store, selector)
}
