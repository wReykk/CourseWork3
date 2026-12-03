import { describe, expect, it, vi } from 'vitest'
import { uk } from '@renderer/ui/strings'
import { PlaylistEditor } from './PlaylistEditor'
import { AddTracksCommand, MoveTrackCommand, RemoveTracksCommand, RenamePlaylistCommand } from './commands'
import { FakePlaylistServer } from './testing'

async function open(trackIds = ['a', 'b', 'c']) {
  const server = new FakePlaylistServer(trackIds, 'Ранок', 'бадьоре')
  const notify = vi.fn()
  const editor = new PlaylistEditor(server, notify)
  await editor.open('p1')
  return { server, notify, editor }
}

const ids = (editor: PlaylistEditor) => editor.playlist?.items.map((i) => i.track?.id)

describe('PlaylistEditor', () => {
  it('series of edits with undo/redo matches server', async () => {
    const { server, editor } = await open()
    const versions: number[] = [editor.playlist!.version]
    const check = () => {
      expect(editor.playlist).toEqual(server.playlist)
      versions.push(editor.playlist!.version)
    }

    expect(await editor.run(new AddTracksCommand(['x'], 1))).toBe(true)
    check()
    expect(await editor.run(new MoveTrackCommand(3, 0))).toBe(true)
    check()
    expect(await editor.run(new RemoveTracksCommand([2]))).toBe(true)
    check()
    expect(ids(editor)).toEqual(['c', 'a', 'b'])

    expect(await editor.undo()).toBe(true)
    check()
    expect(await editor.undo()).toBe(true)
    check()
    expect(ids(editor)).toEqual(['a', 'x', 'b', 'c'])
    expect(await editor.redo()).toBe(true)
    check()
    expect(ids(editor)).toEqual(['c', 'a', 'x', 'b'])
    expect(editor.canUndo).toBe(true)
    expect(editor.canRedo).toBe(true)

    expect(versions).toEqual([...versions].sort((a, b) => a - b))
    expect(new Set(versions).size).toBe(versions.length)
  })

  it('409 reloads, clears history, notifies', async () => {
    const { server, editor, notify } = await open()
    await editor.run(new RemoveTracksCommand([0]))
    server.editElsewhere()

    expect(await editor.run(new MoveTrackCommand(0, 1))).toBe(false)

    expect(notify).toHaveBeenCalledWith(uk.playlistChangedElsewhere)
    expect(editor.playlist).toEqual(server.playlist)
    expect(editor.canUndo).toBe(false)
    expect(editor.canRedo).toBe(false)
  })

  it('network error keeps history and notifies', async () => {
    const { server, editor, notify } = await open()
    await editor.run(new RemoveTracksCommand([0]))
    server.failNetwork = true

    expect(await editor.run(new MoveTrackCommand(0, 1))).toBe(false)
    expect(await editor.undo()).toBe(false)

    expect(notify).toHaveBeenCalledWith(uk.offlineEditBlocked)
    expect(editor.canUndo).toBe(true)
    expect(editor.canRedo).toBe(false)
    server.failNetwork = false
    expect(await editor.undo()).toBe(true)
    expect(ids(editor)).toEqual(['a', 'b', 'c'])
  })

  it('restoreInitial', async () => {
    const { server, editor } = await open()
    await editor.run(new RemoveTracksCommand([1]))
    await editor.run(new AddTracksCommand(['y', 'z'], 0))
    await editor.run(new RenamePlaylistCommand('Вечір', null))

    expect(await editor.restoreInitial()).toBe(true)
    expect(ids(editor)).toEqual(['a', 'b', 'c'])
    expect(server.playlist).toMatchObject({ title: 'Ранок', description: 'бадьоре' })

    expect(await editor.undo()).toBe(true)
    expect(ids(editor)).toEqual(['y', 'z', 'a', 'c'])
    expect(server.playlist).toMatchObject({ title: 'Вечір', description: null })
  })

  it('isModified tells whether there is anything to restore', async () => {
    const { editor } = await open()
    expect(editor.isModified).toBe(false)

    await editor.run(new MoveTrackCommand(0, 2))
    expect(editor.isModified).toBe(true)
    await editor.undo()
    expect(editor.isModified).toBe(false)
  })

  it('a command with nothing to do is not sent', async () => {
    const { server, editor } = await open()
    const calls = server.calls

    expect(await editor.run(new RemoveTracksCommand([]))).toBe(false)
    expect(await editor.run(new MoveTrackCommand(1, 1))).toBe(false)

    expect(server.calls).toBe(calls)
    expect(editor.canUndo).toBe(false)
  })
})
