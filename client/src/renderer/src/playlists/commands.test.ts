import { describe, expect, it } from 'vitest'
import { AddTracksCommand, MoveTrackCommand, RemoveTracksCommand, RenamePlaylistCommand, RestoreSnapshotCommand } from './commands'
import { PlaylistMemento } from './PlaylistMemento'
import { FakePlaylistServer } from './testing'

describe('playlist commands', () => {
  it('remove then undo restores positions', async () => {
    const server = new FakePlaylistServer(['a', 'b', 'c', 'd'])
    const before = server.playlist.items.map((i) => i.id)
    const remove = new RemoveTracksCommand([3, 1])

    await server.apply(remove.execute(server.playlist))
    expect(server.trackIds).toEqual(['a', 'c'])

    await server.apply(remove.undo(server.playlist))
    expect(server.trackIds).toEqual(['a', 'b', 'c', 'd'])
    const after = server.playlist.items.map((i) => i.id)
    expect(after[1]).not.toBe(before[1])
    expect(after[3]).not.toBe(before[3])
  })

  it('undo after server reassigned ids', async () => {
    const server = new FakePlaylistServer(['a', 'b'])
    const add = new AddTracksCommand(['x'], null)
    const remove = new RemoveTracksCommand([2])

    await server.apply(add.execute(server.playlist))
    await server.apply(remove.execute(server.playlist))
    await server.apply(remove.undo(server.playlist))
    expect(server.trackIds).toEqual(['a', 'b', 'x'])

    await server.apply(add.undo(server.playlist))
    expect(server.trackIds).toEqual(['a', 'b'])
  })

  it('add several at a position and undo', async () => {
    const server = new FakePlaylistServer(['a', 'b'])
    const add = new AddTracksCommand(['x', 'y'], 1)

    await server.apply(add.execute(server.playlist))
    expect(server.trackIds).toEqual(['a', 'x', 'y', 'b'])
    await server.apply(add.undo(server.playlist))
    expect(server.trackIds).toEqual(['a', 'b'])
  })

  it('move undo', async () => {
    const server = new FakePlaylistServer(['a', 'b', 'c', 'd'])
    const move = new MoveTrackCommand(0, 2)

    await server.apply(move.execute(server.playlist))
    expect(server.trackIds).toEqual(['b', 'c', 'a', 'd'])
    await server.apply(move.undo(server.playlist))
    expect(server.trackIds).toEqual(['a', 'b', 'c', 'd'])
  })

  it('rename undo restores old title and description', async () => {
    const server = new FakePlaylistServer(['a'], 'Старе', 'старий опис')
    const rename = new RenamePlaylistCommand('Нове', 'новий опис')

    await server.apply(rename.execute(server.playlist))
    expect(server.playlist).toMatchObject({ title: 'Нове', description: 'новий опис' })
    await server.apply(rename.undo(server.playlist))
    expect(server.playlist).toMatchObject({ title: 'Старе', description: 'старий опис' })
  })

  it('rename without description keeps it', async () => {
    const server = new FakePlaylistServer(['a'], 'Старе', 'опис')
    const rename = new RenamePlaylistCommand('Нове')

    expect(rename.execute(server.playlist)).toEqual({ meta: { title: 'Нове' } })
    expect(rename.undo(server.playlist)).toEqual({ meta: { title: 'Старе' } })
  })

  describe('local files in a playlist', () => {
    const song = { path: 'C:/m/song.mp3', title: 'Song', artist: 'A', durationSec: 100, format: 'MP3' as const }

    it('a local file is added and removed again by undo', async () => {
      const server = new FakePlaylistServer(['a'])
      const add = new AddTracksCommand([{ local: song }], null)

      await server.apply(add.execute(server.playlist))
      expect(server.trackIds).toEqual(['a', 'local:C:/m/song.mp3'])
      expect(server.playlist.items[1]?.local).toEqual(song)

      await server.apply(add.undo(server.playlist))
      expect(server.trackIds).toEqual(['a'])
    })

    it('a removed local file comes back with its tags on undo', async () => {
      const server = new FakePlaylistServer(['a'])
      await server.apply(new AddTracksCommand([{ local: song }, 'b'], null).execute(server.playlist))
      const remove = new RemoveTracksCommand([1])

      await server.apply(remove.execute(server.playlist))
      expect(server.trackIds).toEqual(['a', 'b'])
      await server.apply(remove.undo(server.playlist))

      expect(server.trackIds).toEqual(['a', 'local:C:/m/song.mp3', 'b'])
      expect(server.playlist.items[1]?.local).toEqual(song)
    })

    it('"restore the initial state" brings local files back and the memento sees them', async () => {
      const server = new FakePlaylistServer(['a'])
      await server.apply(new AddTracksCommand([{ local: song }], null).execute(server.playlist))
      const initial = PlaylistMemento.of(server.playlist)
      await server.apply(new RemoveTracksCommand([0, 1]).execute(server.playlist))
      expect(initial.matches(server.playlist)).toBe(false)

      await server.apply(new RestoreSnapshotCommand(initial).execute(server.playlist))

      expect(server.trackIds).toEqual(['a', 'local:C:/m/song.mp3'])
      expect(initial.matches(server.playlist)).toBe(true)
    })
  })
})
