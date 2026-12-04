import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { catalogItem } from '@renderer/playback/testing'
import { Sidebar } from '../layout/Sidebar'
import { uk } from '../strings'
import { UploadTracks } from './UploadTracks'
import { UsersTable } from './UsersTable'

function servicesWith(api: object, role: 'ADMIN' | 'LISTENER' = 'ADMIN') {
  const store = createAppStore({
    session: { logout: async () => {} },
    player: { dropCatalogItems: () => {} },
    saveTheme: async () => {}
  })
  store.getState().signedIn({ id: 'me', username: 'Адмін', email: 'a@x.io', role })
  return { api, store } as unknown as Services
}

describe('admin', () => {
  it('shows imported and skipped summary', async () => {
    const track = catalogItem('t1')
    const upload = vi.fn(async () => ({
      imported: [track.kind === 'CATALOG' ? track.track : null],
      skipped: ['notes.txt', 'broken.flac']
    }))
    render(
      <ServicesContext.Provider value={servicesWith({ admin: { upload } })}>
        <UploadTracks />
      </ServicesContext.Provider>
    )
    const files = [new File(['a'], 'song.mp3'), new File(['b'], 'notes.txt'), new File(['c'], 'broken.flac')]

    // The real dialog lets the admin pick "all files"; the server decides what is audio.
    await userEvent.setup({ applyAccept: false }).upload(screen.getByLabelText(uk.admin.chooseFiles), files)

    expect(upload).toHaveBeenCalledWith(files)
    const summary = await screen.findByRole('status')
    expect(summary).toHaveTextContent(uk.admin.imported(1))
    expect(summary).toHaveTextContent('notes.txt')
    expect(summary).toHaveTextContent('broken.flac')
  })

  it('hidden for listener', () => {
    render(
      <ServicesContext.Provider value={servicesWith({}, 'LISTENER')}>
        <Sidebar />
      </ServicesContext.Provider>
    )

    expect(screen.queryByRole('button', { name: uk.nav.admin })).toBeNull()
    expect(screen.getByRole('button', { name: uk.nav.home })).toBeInTheDocument()
  })

  it('admin sees the admin section', () => {
    render(
      <ServicesContext.Provider value={servicesWith({}, 'ADMIN')}>
        <Sidebar />
      </ServicesContext.Provider>
    )

    expect(screen.getByRole('button', { name: uk.nav.admin })).toBeInTheDocument()
  })

  it('users table blocks others but not yourself', async () => {
    const users = [
      { id: 'me', username: 'Адмін', email: 'a@x.io', role: 'ADMIN', blocked: false, createdAt: '2026-12-01T10:00:00Z' },
      { id: 'u2', username: 'Слухач', email: 'l@x.io', role: 'LISTENER', blocked: false, createdAt: '2026-12-01T11:00:00Z' }
    ]
    const setBlocked = vi.fn(async (id: string, blocked: boolean) => ({ ...users[1]!, id, blocked }))
    render(
      <ServicesContext.Provider value={servicesWith({ admin: { users: async () => users, setBlocked } })}>
        <UsersTable />
      </ServicesContext.Provider>
    )

    const meRow = (await screen.findByText('a@x.io')).closest('tr') as HTMLElement
    const otherRow = screen.getByText('l@x.io').closest('tr') as HTMLElement
    expect(within(meRow).getByRole('button', { name: uk.admin.block })).toBeDisabled()

    await userEvent.click(within(otherRow).getByRole('button', { name: uk.admin.block }))

    expect(setBlocked).toHaveBeenCalledWith('u2', true)
    expect(await within(otherRow).findByRole('button', { name: uk.admin.unblock })).toBeInTheDocument()
  })
})
