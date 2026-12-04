import { describe, expect, it } from 'vitest'
import { createApi } from './endpoints'
import { HttpClient } from './http'
import { Session } from './session'
import { empty, fakeFetch, json, jwt, memoryStorage, type Call } from './testing'

const BASE = 'http://srv'

function setup(handler: (call: Call) => Response) {
  const { fetch, calls } = fakeFetch(handler)
  const session = new Session({ baseUrl: () => BASE, storage: memoryStorage(), fetch })
  session.accessToken = jwt(600)
  const api = createApi(new HttpClient({ baseUrl: () => BASE, session, fetch }))
  return { api, calls }
}

describe('createApi', () => {
  it('player state 204 is null', async () => {
    const { api } = setup(() => empty(204))

    await expect(api.playerState.get()).resolves.toBeNull()
  })

  it('applyOperations sends version and operations', async () => {
    const { api, calls } = setup(() => json(200, { id: 'p1' }))

    await api.playlists.applyOperations('p1', 3, [{ type: 'REMOVE', itemId: 'i1' }])

    expect(calls[0]).toMatchObject({
      method: 'PATCH',
      url: `${BASE}/api/playlists/p1/items`,
      body: { version: 3, operations: [{ type: 'REMOVE', itemId: 'i1' }] }
    })
  })

  it('admin upload uses the files field', async () => {
    const { api, calls } = setup(() => json(201, { imported: [], skipped: [] }))

    await api.admin.upload([new File(['a'], 'a.mp3'), new File(['b'], 'b.flac')])

    const form = calls[0]?.body as FormData
    expect(form.getAll('files').map((f) => (f as File).name)).toEqual(['a.mp3', 'b.flac'])
  })

  it('M3U import sends file and title', async () => {
    const { api, calls } = setup(() => json(201, { playlist: {}, skipped: [] }))

    await api.playlists.importM3u(new File(['#EXTM3U'], 'mix.m3u'), 'Мікс')

    const form = calls[0]?.body as FormData
    expect(calls[0]?.url).toBe(`${BASE}/api/playlists/import`)
    expect((form.get('file') as File).name).toBe('mix.m3u')
    expect(form.get('title')).toBe('Мікс')
  })

  it('recordListen posts history entry', async () => {
    const { api, calls } = setup(() => empty(201))

    await api.me.recordListen('t1', 42)

    expect(calls[0]).toMatchObject({ method: 'POST', url: `${BASE}/api/me/history`, body: { trackId: 't1', listenedSec: 42 } })
  })
})
