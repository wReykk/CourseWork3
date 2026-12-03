import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalLibrary } from '@renderer/library/localLibrary'
import { ServicesContext, type Services } from '@renderer/store/services'
import type { AppConfig } from '@shared/bridge'
import type { LocalTrack } from '@shared/types'
import { uk } from '../strings'
import { LocalFilesPage } from './LibraryPages'

function song(n: number, title: string, artist: string, durationSec: number): LocalTrack {
  return { path: `C:/m/${n}.mp3`, title, artist, album: null, durationSec, format: 'MP3', codec: null, bitrateKbps: null, sampleRateHz: null }
}

async function renderPage() {
  const tracks = [song(1, 'Apple', 'Charli XCX', 152), song(2, 'Seashore', 'Mitski', 90), song(3, 'Club classics', 'Charli XCX', 154)]
  let saved = { localEdits: {}, localRemoved: [] } as unknown as AppConfig
  const local = new LocalLibrary(
    {
      pickFiles: async () => ({ tracks, skipped: [] }),
      pickFolder: async () => ({ tracks: [], skipped: [] }),
      scan: async () => ({ tracks: [], skipped: [] }),
      rescanSaved: async () => ({ tracks: [], skipped: [] }),
      pathForFile: () => ''
    },
    vi.fn(),
    { get: async () => saved, update: async (p: Partial<AppConfig>) => (saved = { ...saved, ...p }) }
  )
  await local.addFiles()
  const player = { state: { current: null, playing: false }, onChange: () => () => {}, playList: vi.fn() }
  const services = { local, player, bridge: { local: { pathForFile: () => '' } }, store: { getState: () => ({ notify: vi.fn() }) } }
  render(
    <ServicesContext.Provider value={services as unknown as Services}>
      <LocalFilesPage />
    </ServicesContext.Provider>
  )
}

const titles = () => [...document.querySelectorAll('.tracks__name')].map((e) => e.textContent)

describe('LocalFilesPage', () => {
  it('the search box filters the list by title, artist or album', async () => {
    await renderPage()

    await userEvent.type(screen.getByRole('searchbox', { name: uk.library.search }), 'charli')

    expect(titles()).toEqual(['Apple', 'Club classics'])
  })

  it('the sort control reorders the list', async () => {
    await renderPage()

    await userEvent.selectOptions(screen.getByRole('combobox', { name: uk.library.sortBy }), uk.library.sort.duration)

    expect(titles()).toEqual(['Seashore', 'Apple', 'Club classics'])
  })

  it('nothing found: says so instead of an empty table', async () => {
    await renderPage()

    await userEvent.type(screen.getByRole('searchbox', { name: uk.library.search }), 'zzz')

    expect(screen.getByText(uk.library.nothingFound)).toBeInTheDocument()
  })
})
