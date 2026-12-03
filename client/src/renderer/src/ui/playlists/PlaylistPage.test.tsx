import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PlaybackQueue } from '@renderer/playback/PlaybackQueue'
import { PlayerController } from '@renderer/playback/PlayerController'
import { FakeFacade } from '@renderer/playback/testing'
import { PlaylistEditor } from '@renderer/playlists/PlaylistEditor'
import { FakePlaylistServer } from '@renderer/playlists/testing'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { Toasts } from '../common/Toasts'
import { uk } from '../strings'
import { TRACKS_DRAG_TYPE } from '../tracks/dragTracks'
import type { LocalItemDto } from '@shared/dto'
import { PlaylistPage } from './PlaylistPage'

async function renderPage(trackIds = ['a', 'b', 'c'], localFiles: LocalItemDto[] = [], onDisk: string[] = []) {
  const server = new FakePlaylistServer(trackIds, 'Ранок', 'бадьоре')
  if (localFiles.length > 0) {
    await server.applyOperations('p1', 0, localFiles.map((local) => ({ type: 'ADD', local })))
  }
  const resolve = vi.fn(async (paths: string[]) => {
    const found = localFiles.filter((f) => paths.includes(f.path) && onDisk.includes(f.path))
    return new Map(found.map((f) => [f.path, { ...f, album: null, codec: null, bitrateKbps: null, sampleRateHz: null }]))
  })
  const player = new PlayerController({
    facade: new FakeFacade(),
    queue: new PlaybackQueue(),
    recordListen: async () => {},
    notify: () => {}
  })
  const store = createAppStore({ session: { logout: async () => {} }, player, saveTheme: async () => {} })
  store.setState({ mode: 'online' })
  const editor = new PlaylistEditor(server, (m) => store.getState().notify(m, 'error'))
  const services = {
    store,
    editor,
    player,
    queue: player.queue,
    playlists: { refresh: vi.fn(async () => {}), remove: vi.fn(async () => {}), summaries: [], onChange: () => () => {} },
    api: { playlists: { exportM3u: vi.fn(async () => '#EXTM3U\n') }, me: { like: vi.fn(), unlike: vi.fn() } },
    bridge: { saveFile: vi.fn(async () => true) },
    local: { resolve }
  } as unknown as Services
  render(
    <ServicesContext.Provider value={services}>
      <PlaylistPage id="p1" />
      <Toasts />
    </ServicesContext.Provider>
  )
  await screen.findByRole('heading', { name: 'Ранок' })
  return { server, editor, services, store, player }
}

const titles = () =>
  screen
    .getAllByRole('row')
    .slice(1)
    .map((r) => within(r).getAllByText(/^[a-z]$/)[0]?.textContent)

describe('PlaylistPage', () => {
  it('Ctrl+Z undoes last edit, Ctrl+Y redoes it', async () => {
    const { server } = await renderPage()

    await userEvent.click(screen.getAllByRole('button', { name: uk.playlists.removeTrack })[0]!)
    expect(server.trackIds).toEqual(['b', 'c'])

    await userEvent.keyboard('{Control>}z{/Control}')
    expect(server.trackIds).toEqual(['a', 'b', 'c'])
    expect(titles()).toEqual(['a', 'b', 'c'])

    await userEvent.keyboard('{Control>}y{/Control}')
    expect(server.trackIds).toEqual(['b', 'c'])
  })

  it('restore button disabled until changed', async () => {
    const { server } = await renderPage()
    const restore = screen.getByRole('button', { name: uk.playlistCommands.restore })
    expect(restore).toBeDisabled()

    await userEvent.click(screen.getAllByRole('button', { name: uk.playlists.removeTrack })[1]!)
    expect(restore).toBeEnabled()

    await userEvent.click(restore)
    expect(server.trackIds).toEqual(['a', 'b', 'c'])
    expect(restore).toBeDisabled()
  })

  it('conflict toast shown on 409', async () => {
    const { server } = await renderPage()
    server.editElsewhere()

    await userEvent.click(screen.getAllByRole('button', { name: uk.playlists.removeTrack })[0]!)

    expect(await screen.findByRole('alert')).toHaveTextContent(uk.playlistChangedElsewhere)
    expect(screen.getByRole('button', { name: uk.playlists.undo })).toBeDisabled()
  })

  it('Delete removes the selected rows', async () => {
    const { server } = await renderPage(['a', 'b', 'c', 'd'])
    const rows = screen.getAllByRole('row').slice(1)

    await userEvent.click(rows[1]!)
    fireEvent.click(rows[3]!, { ctrlKey: true })
    await userEvent.keyboard('{Delete}')

    expect(server.trackIds).toEqual(['a', 'c'])
  })

  it('drag a row onto another moves it', async () => {
    const { server } = await renderPage(['a', 'b', 'c'])
    const rows = screen.getAllByRole('row').slice(1)
    const data = new Map<string, string>()
    const dataTransfer = {
      setData: (k: string, v: string) => data.set(k, v),
      getData: (k: string) => data.get(k) ?? '',
      effectAllowed: 'move',
      dropEffect: 'move'
    }

    await act(async () => {
      fireEvent.dragStart(rows[0]!, { dataTransfer })
      fireEvent.dragOver(rows[2]!, { dataTransfer })
      fireEvent.drop(rows[2]!, { dataTransfer })
    })

    expect(server.trackIds).toEqual(['b', 'c', 'a'])
  })

  it('a row dragged out of the playlist carries its track, so it can be dropped on another playlist', async () => {
    await renderPage(['a', 'b', 'c'])
    const rows = screen.getAllByRole('row').slice(1)
    const data = new Map<string, string>()
    const dataTransfer = { setData: (k: string, v: string) => data.set(k, v), effectAllowed: '' }

    fireEvent.dragStart(rows[1]!, { dataTransfer })

    expect(JSON.parse(data.get(TRACKS_DRAG_TYPE)!)).toEqual([{ trackId: 'b' }])
    // moving inside the list and copying to the sidebar must both be allowed
    expect(dataTransfer.effectAllowed).toBe('copyMove')
  })

  it('rename by clicking the title', async () => {
    const { server } = await renderPage()

    await userEvent.click(screen.getByRole('heading', { name: 'Ранок' }))
    const input = screen.getByRole('textbox', { name: uk.playlists.title })
    await userEvent.clear(input)
    await userEvent.type(input, 'Вечір{Enter}')

    expect(server.playlist.title).toBe('Вечір')
  })

  it('export M3U saves the server text through the bridge', async () => {
    const { services } = await renderPage()

    await userEvent.click(screen.getByRole('button', { name: uk.playlists.exportM3u }))

    expect(services.bridge.saveFile).toHaveBeenCalledWith({ defaultName: 'Ранок.m3u', content: '#EXTM3U\n' })
  })

  it('local files of the playlist: one found on this computer plays, a missing one is shown unavailable', async () => {
    const here = { path: 'C:/m/here.mp3', title: 'Тут', artist: 'A', durationSec: 60, format: 'MP3' as const }
    const gone = { path: 'C:/m/gone.mp3', title: 'Нема', artist: 'B', durationSec: 60, format: 'MP3' as const }
    const { player } = await renderPage(['a'], [here, gone], [here.path])

    const goneRow = (await screen.findByText('Нема')).closest('[role="row"]') as HTMLElement
    await waitFor(() => expect(goneRow).toHaveClass('tracks__row--unavailable'))
    expect(screen.getByText('Тут').closest('[role="row"]')).not.toHaveClass('tracks__row--unavailable')

    await userEvent.click(screen.getByRole('button', { name: uk.playlists.play }))

    expect(player.queue.list.map((e) => e.item.track.title)).toEqual(['a', 'Тут'])
  })
})
