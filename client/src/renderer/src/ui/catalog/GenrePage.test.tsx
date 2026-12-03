import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { TrackDto } from '@renderer/api/types'
import { PlaybackQueue } from '@renderer/playback/PlaybackQueue'
import { PlayerController } from '@renderer/playback/PlayerController'
import { FakeFacade } from '@renderer/playback/testing'
import { track } from '@renderer/playlists/testing'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { GenrePage, loadGenreTracks } from './GenrePage'
import { HomePage } from './HomePage'

const GENRES = [
  { id: 'g-phonk', name: 'Phonk', trackCount: 130 },
  { id: 'g-pop', name: 'Pop', trackCount: 2 }
]
const phonk: TrackDto[] = [...Array(130).keys()].map((i) => track(`p${i}`))

function api() {
  const tracks = vi.fn(async ({ genre, page = 0, size = 50 }: { genre?: string; page?: number; size?: number }) => {
    const all = genre === 'g-phonk' ? phonk : []
    return { items: all.slice(page * size, page * size + size), page, size, total: all.length }
  })
  return { catalog: { genres: vi.fn(async () => GENRES), tracks, albums: vi.fn(async () => ({ items: [], total: 0 })), artists: vi.fn(async () => ({ items: [], total: 0 })) } }
}

function renderWith(node: React.ReactNode) {
  const player = new PlayerController({ facade: new FakeFacade(), queue: new PlaybackQueue(), recordListen: async () => {}, notify: () => {} })
  const store = createAppStore({ session: { logout: async () => {} }, player, saveTheme: async () => {} })
  const services = { api: api(), player, queue: player.queue, store } as unknown as Services
  render(<ServicesContext.Provider value={services}>{node}</ServicesContext.Provider>)
  return { player, store, services }
}

describe('genres', () => {
  it('loadGenreTracks fetches every page of the genre', async () => {
    const a = api()

    const all = await loadGenreTracks(a.catalog as never, 'g-phonk')

    expect(all).toHaveLength(130)
    expect(a.catalog.tracks).toHaveBeenCalledTimes(2)
  })

  it('the genre page plays the whole genre, not only the first page', async () => {
    const { player } = renderWith(<GenrePage id="g-phonk" />)

    await screen.findByRole('heading', { name: 'Phonk' })
    await userEvent.click(await screen.findByRole('button', { name: uk.catalog.playAll }))

    expect(player.queue.list).toHaveLength(130)
  })

  it('home shows a card per genre with its size; a card opens the genre', async () => {
    const { store } = renderWith(<HomePage />)

    const card = await screen.findByRole('button', { name: /Phonk/ })
    expect(card).toHaveTextContent('130 треків')
    await userEvent.click(card)

    expect(store.getState().route).toEqual({ name: 'genre', id: 'g-phonk' })
  })
})
