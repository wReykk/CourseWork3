import { describe, expect, it, vi } from 'vitest'
import type { Api } from '@renderer/api/endpoints'
import { uk } from '@renderer/ui/strings'
import { PlaylistEditor } from './PlaylistEditor'
import { PlaylistLibrary } from './PlaylistLibrary'
import { FakePlaylistServer } from './testing'

function setup(trackIds: string[], answer: boolean) {
  const server = new FakePlaylistServer(trackIds, 'Ранок')
  const api = Object.assign(server, {
    list: async () => [{ id: 'p1', title: 'Ранок' }]
  }) as unknown as Api['playlists']
  const editor = new PlaylistEditor(server, vi.fn())
  const notify = vi.fn()
  const confirm = vi.fn(() => answer)
  const library = new PlaylistLibrary(api, editor, notify, confirm)
  return { server, editor, library, notify, confirm }
}

describe('PlaylistLibrary.addTracks', () => {
  it('a new track is added without asking', async () => {
    const { server, library, confirm } = setup(['a'], true)
    await library.refresh()

    await library.addTracks('p1', ['b'])

    expect(confirm).not.toHaveBeenCalled()
    expect(server.trackIds).toEqual(['a', 'b'])
  })

  it('a track already in the playlist: asks first, and nothing changes when the user says no', async () => {
    const { server, library, confirm, notify } = setup(['a'], false)
    await library.refresh()

    await library.addTracks('p1', ['a'])

    expect(confirm).toHaveBeenCalledWith(uk.playlists.confirmDuplicate('a', 'Ранок'))
    expect(server.trackIds).toEqual(['a'])
    expect(notify).not.toHaveBeenCalled()
  })

  it('the user agrees: the track is added a second time', async () => {
    const { server, library } = setup(['a'], true)
    await library.refresh()

    await library.addTracks('p1', ['a'])

    expect(server.trackIds).toEqual(['a', 'a'])
  })

  it('also asks when the playlist is open in the editor', async () => {
    const { server, editor, library, confirm } = setup(['a'], false)
    await library.refresh()
    await editor.open('p1')

    await library.addTracks('p1', ['a'])

    expect(confirm).toHaveBeenCalledTimes(1)
    expect(server.trackIds).toEqual(['a'])
  })
})
