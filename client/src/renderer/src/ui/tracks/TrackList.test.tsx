import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PlaybackQueue } from '@renderer/playback/PlaybackQueue'
import { catalogItem, localItem } from '@renderer/playback/testing'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { TRACKS_DRAG_TYPE } from './dragTracks'
import { TrackList } from './TrackList'

function renderList(
  items = [catalogItem('a'), catalogItem('b'), localItem('Локальна')],
  extra: object = {},
  playing = false
) {
  const queue = new PlaybackQueue()
  const player = { state: { playing }, onChange: () => () => {}, playPause: vi.fn(async () => {}) }
  const services = {
    queue,
    player,
    api: { me: { like: vi.fn(async () => {}), unlike: vi.fn(async () => {}) } },
    store: { getState: () => ({ notify: vi.fn(), navigate: vi.fn() }) }
  } as unknown as Services
  const onPlay = vi.fn()
  render(
    <ServicesContext.Provider value={services}>
      <TrackList items={items} onPlay={onPlay} {...extra} />
    </ServicesContext.Provider>
  )
  return { onPlay, queue, services, player }
}

describe('TrackList', () => {
  it('double click plays from index', async () => {
    const { onPlay } = renderList()

    await userEvent.dblClick(screen.getByText('Трек b'))

    expect(onPlay).toHaveBeenCalledWith(1)
  })

  it('Enter on a focused row plays it', async () => {
    const { onPlay } = renderList()
    const row = screen.getByText('Локальна').closest('[role="row"]') as HTMLElement

    row.focus()
    await userEvent.keyboard('{Enter}')

    expect(onPlay).toHaveBeenCalledWith(2)
  })

  it('context menu play next calls queue.playNext', async () => {
    const { queue } = renderList()
    const playNext = vi.spyOn(queue, 'playNext')

    fireEvent.contextMenu(screen.getByText('Трек a'))
    await userEvent.click(screen.getByRole('menuitem', { name: uk.tracks.playNext }))

    expect(playNext).toHaveBeenCalledWith([expect.objectContaining({ kind: 'CATALOG' })])
    expect(screen.queryByRole('menu')).toBeNull()
  })

  it('context menu add to queue', async () => {
    const { queue } = renderList()
    const add = vi.spyOn(queue, 'addToQueue')

    fireEvent.contextMenu(screen.getByText('Локальна'))
    await userEvent.click(screen.getByRole('menuitem', { name: uk.tracks.addToQueue }))

    expect(add).toHaveBeenCalledWith([expect.objectContaining({ kind: 'LOCAL' })])
  })

  it('a local file can be added to a playlist too (by its path and tags); it has no like', async () => {
    const onAddToPlaylist = vi.fn()
    renderList(undefined, { playlistTargets: [{ id: 'p1', title: 'Ранок' }], onAddToPlaylist })

    fireEvent.contextMenu(screen.getByText('Локальна'))
    expect(screen.queryByRole('menuitem', { name: uk.tracks.like })).toBeNull()
    await userEvent.click(screen.getByRole('menuitem', { name: uk.tracks.addToPlaylist }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ранок' }))

    expect(onAddToPlaylist).toHaveBeenCalledWith('p1', [
      { local: expect.objectContaining({ title: 'Локальна', path: expect.stringContaining('Локальна.mp3'), format: 'MP3' }) }
    ])
  })

  it('add to playlist from the submenu', async () => {
    const onAddToPlaylist = vi.fn()
    renderList(undefined, { playlistTargets: [{ id: 'p1', title: 'Ранок' }], onAddToPlaylist })

    fireEvent.contextMenu(screen.getByText('Трек b'))
    await userEvent.click(screen.getByRole('menuitem', { name: uk.tracks.addToPlaylist }))
    await userEvent.click(screen.getByRole('menuitem', { name: 'Ранок' }))

    expect(onAddToPlaylist).toHaveBeenCalledWith('p1', [{ trackId: 'b' }])
  })

  it('file info shows format details', async () => {
    renderList()

    fireEvent.contextMenu(screen.getByText('Трек a'))
    await userEvent.click(screen.getByRole('menuitem', { name: uk.tracks.fileInfo }))

    expect(screen.getByRole('dialog')).toHaveTextContent('MP3')
  })

  it('like toggles through the API', async () => {
    const { services } = renderList()

    await userEvent.click(screen.getAllByRole('button', { name: uk.tracks.like })[0]!)

    expect(services.api.me.like).toHaveBeenCalledWith('a')
    expect(screen.getAllByRole('button', { name: uk.tracks.unlike })).toHaveLength(1)
  })

  it('shows durations as m:ss', () => {
    renderList([catalogItem('a', 125)])

    expect(screen.getByText('2:05')).toBeInTheDocument()
  })

  it('a local track can be edited or removed from its menu', async () => {
    const onEditLocal = vi.fn()
    const onRemoveLocal = vi.fn()
    renderList(undefined, { onEditLocal, onRemoveLocal })

    fireEvent.contextMenu(screen.getByText('Локальна'))
    await userEvent.click(screen.getByRole('menuitem', { name: uk.library.edit }))
    fireEvent.contextMenu(screen.getByText('Локальна'))
    await userEvent.click(screen.getByRole('menuitem', { name: uk.library.remove }))

    expect(onEditLocal).toHaveBeenCalledWith(expect.objectContaining({ title: 'Локальна' }))
    expect(onRemoveLocal).toHaveBeenCalledWith(expect.objectContaining({ title: 'Локальна' }))
  })

  it('catalog tracks have no local edit or remove items', () => {
    renderList(undefined, { onEditLocal: vi.fn(), onRemoveLocal: vi.fn() })

    fireEvent.contextMenu(screen.getByText('Трек a'))

    expect(screen.queryByRole('menuitem', { name: uk.library.edit })).toBeNull()
    expect(screen.queryByRole('menuitem', { name: uk.library.remove })).toBeNull()
  })

  it('a row can be dragged onto a playlist: a catalog row carries its track, a local row its file', () => {
    renderList()
    const data: Record<string, string> = {}
    const dataTransfer = { setData: (t: string, v: string) => (data[t] = v), effectAllowed: '' }

    const row = screen.getByText('Трек b').closest('[role="row"]') as HTMLElement
    fireEvent.dragStart(row, { dataTransfer })
    expect(row).toHaveAttribute('draggable', 'true')
    expect(JSON.parse(data[TRACKS_DRAG_TYPE]!)).toEqual([{ trackId: 'b' }])

    const localRow = screen.getByText('Локальна').closest('[role="row"]') as HTMLElement
    fireEvent.dragStart(localRow, { dataTransfer })
    expect(JSON.parse(data[TRACKS_DRAG_TYPE]!)).toEqual([{ local: expect.objectContaining({ title: 'Локальна' }) }])
  })

  it('an unavailable row (a local file missing on this computer) is dimmed and cannot be played', async () => {
    const { onPlay } = renderList(undefined, { unavailable: (i: number) => i === 2 })
    const row = screen.getByText('Локальна').closest('[role="row"]') as HTMLElement

    expect(row).toHaveClass('tracks__row--unavailable')
    expect(row).toHaveAttribute('title', uk.playlists.fileMissing)
    await userEvent.dblClick(screen.getByText('Локальна'))
    expect(onPlay).not.toHaveBeenCalled()
  })

  it('one click on the play button of a row plays the list from it', async () => {
    const { onPlay } = renderList()

    await userEvent.click(screen.getByRole('button', { name: uk.tracks.playTrack('Трек b') }))

    expect(onPlay).toHaveBeenCalledTimes(1)
    expect(onPlay).toHaveBeenCalledWith(1)
  })

  it('on the playing row the button pauses and resumes instead of restarting', async () => {
    const { onPlay, player } = renderList(undefined, { playingTrackId: 'a' }, true)

    await userEvent.click(screen.getByRole('button', { name: uk.player.pause }))

    expect(player.playPause).toHaveBeenCalledTimes(1)
    expect(onPlay).not.toHaveBeenCalled()
  })

  it('the play button does not select the row it sits in', async () => {
    const onClick = vi.fn()
    renderList(undefined, { rowProps: () => ({ onClick }) })

    await userEvent.click(screen.getByRole('button', { name: uk.tracks.playTrack('Трек a') }))

    expect(onClick).not.toHaveBeenCalled()
  })
})
