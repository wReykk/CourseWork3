import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LocalLibrary } from '@renderer/library/localLibrary'
import { localItem } from '@renderer/playback/testing'
import { ServicesContext, type Services } from '@renderer/store/services'
import type { AppConfig } from '@shared/bridge'
import type { LocalTrack } from '@shared/types'
import { uk } from '../strings'
import { LocalTrackDialog } from './LocalTrackDialog'

const fileTrack = localItem('Пісня').track as LocalTrack

async function setup() {
  let saved = { localEdits: {}, localRemoved: [] } as unknown as AppConfig
  const config = {
    get: async () => saved,
    update: async (patch: Partial<AppConfig>) => (saved = { ...saved, ...patch })
  }
  const library = new LocalLibrary(
    {
      pickFiles: async () => ({ tracks: [fileTrack], skipped: [] }),
      pickFolder: async () => ({ tracks: [], skipped: [] }),
      scan: async () => ({ tracks: [], skipped: [] }),
      rescanSaved: async () => ({ tracks: [], skipped: [] }),
      pathForFile: () => ''
    },
    vi.fn(),
    config
  )
  await library.addFiles()
  const onClose = vi.fn()
  const view = (track: LocalTrack) =>
    render(
      <ServicesContext.Provider value={{ local: library } as unknown as Services}>
        <LocalTrackDialog track={track} onClose={onClose} />
      </ServicesContext.Provider>
    )
  return { library, onClose, view }
}

describe('LocalTrackDialog', () => {
  it('saves a new title, artist and album inside the app', async () => {
    const { library, onClose, view } = await setup()
    view(library.tracks[0]!)

    const title = screen.getByLabelText(uk.tracks.title)
    expect(title).toHaveValue('Пісня')
    await userEvent.clear(title)
    await userEvent.type(title, 'Нова пісня')
    await userEvent.clear(screen.getByLabelText(uk.library.artist))
    await userEvent.type(screen.getByLabelText(uk.library.artist), 'Гурт')
    await userEvent.type(screen.getByLabelText(uk.tracks.album), 'Платівка')
    await userEvent.click(screen.getByRole('button', { name: uk.library.save }))

    expect(library.tracks[0]).toMatchObject({ title: 'Нова пісня', artist: 'Гурт', album: 'Платівка' })
    expect(onClose).toHaveBeenCalled()
  })

  it('an empty title cannot be saved', async () => {
    const { library, view } = await setup()
    view(library.tracks[0]!)

    await userEvent.clear(screen.getByLabelText(uk.tracks.title))

    expect(screen.getByRole('button', { name: uk.library.save })).toBeDisabled()
  })

  it('"restore from file" appears only for an edited track and brings the file tags back', async () => {
    const { library, onClose, view } = await setup()
    const first = view(library.tracks[0]!)
    expect(screen.queryByRole('button', { name: uk.library.reset })).toBeNull()
    first.unmount()

    await library.edit(fileTrack.path, { title: 'Інша', artist: 'X', album: null })
    view(library.tracks[0]!)
    await userEvent.click(screen.getByRole('button', { name: uk.library.reset }))

    expect(library.tracks[0]).toEqual(fileTrack)
    expect(onClose).toHaveBeenCalled()
  })
})
