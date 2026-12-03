import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { NewPlaylistDialog } from './NewPlaylistDialog'
import { PlaylistSidebarList } from './PlaylistSidebarList'

function services() {
  const store = createAppStore({ session: { logout: async () => {} }, player: { dropCatalogItems: () => {} }, saveTheme: async () => {} })
  const playlists = {
    summaries: [],
    onChange: () => () => {},
    refresh: vi.fn(async () => {}),
    create: vi.fn(async () => ({ id: 'new' })),
    importM3u: vi.fn(async () => ({ id: 'imported' }))
  }
  return { store, playlists } as unknown as Services & { playlists: typeof playlists }
}

describe('M3U import', () => {
  it('lives in the "New playlist" dialog: the sidebar has only "+ New playlist"', () => {
    render(
      <ServicesContext.Provider value={services()}>
        <PlaylistSidebarList />
      </ServicesContext.Provider>
    )

    expect(screen.queryByRole('button', { name: uk.playlists.importM3u })).toBeNull()
    expect(screen.getByRole('button', { name: `+ ${uk.playlists.newPlaylist}` })).toBeInTheDocument()
  })

  it('choosing a file in the dialog imports it and opens the new playlist', async () => {
    const s = services()
    const onClose = vi.fn()
    render(
      <ServicesContext.Provider value={s}>
        <NewPlaylistDialog onClose={onClose} />
      </ServicesContext.Provider>
    )
    const file = new File(['#EXTM3U\n'], 'list.m3u', { type: 'audio/x-mpegurl' })

    expect(screen.getByRole('button', { name: uk.playlists.importFromFile })).toBeInTheDocument()
    fireEvent.change(screen.getByTestId('m3u-input'), { target: { files: [file] } })
    await vi.waitFor(() => expect(onClose).toHaveBeenCalled())

    expect(s.playlists.importM3u).toHaveBeenCalledWith(file)
    expect(s.store.getState().route).toEqual({ name: 'playlist', id: 'imported' })
  })
})
