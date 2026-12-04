import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { TRACKS_DRAG_TYPE } from '../tracks/dragTracks'
import { PlaylistSidebarList } from './PlaylistSidebarList'

function renderList() {
  const store = createAppStore({
    session: { logout: async () => {} },
    player: { dropCatalogItems: () => {} },
    saveTheme: async () => {}
  })
  const playlists = {
    summaries: [
      { id: 'p1', title: 'Ранок' },
      { id: 'p2', title: 'Вечір' }
    ],
    onChange: () => () => {},
    refresh: vi.fn(async () => {}),
    addTracks: vi.fn(async () => {})
  }
  render(
    <ServicesContext.Provider value={{ store, playlists } as unknown as Services}>
      <PlaylistSidebarList />
    </ServicesContext.Provider>
  )
  return { playlists }
}

function transfer(data: Record<string, string>) {
  return { types: Object.keys(data), getData: (t: string) => data[t] ?? '', dropEffect: '' }
}

describe('PlaylistSidebarList', () => {
  it('tracks dropped on a playlist are added to it (one drag instead of a menu)', () => {
    const { playlists } = renderList()
    const target = screen.getByRole('button', { name: 'Вечір' })
    const local = { path: 'C:/m/x.mp3', title: 'X', artist: 'A', durationSec: 1, format: 'MP3' }
    const dataTransfer = transfer({ [TRACKS_DRAG_TYPE]: JSON.stringify([{ trackId: 'a' }, { local }]) })

    fireEvent.dragOver(target, { dataTransfer })
    expect(target).toHaveClass('nav-item--drop')
    fireEvent.drop(target, { dataTransfer })

    expect(playlists.addTracks).toHaveBeenCalledWith('p2', [{ trackId: 'a' }, { local }])
    expect(target).not.toHaveClass('nav-item--drop')
  })

  it('other things dragged over a playlist (files, text) are ignored', () => {
    const { playlists } = renderList()
    const target = screen.getByRole('button', { name: 'Ранок' })
    const dataTransfer = transfer({ 'text/plain': 'hello' })

    fireEvent.dragOver(target, { dataTransfer })
    fireEvent.drop(target, { dataTransfer })

    expect(target).not.toHaveClass('nav-item--drop')
    expect(playlists.addTracks).not.toHaveBeenCalled()
  })
})
