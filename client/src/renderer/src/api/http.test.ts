import { describe, expect, it, vi } from 'vitest'
import { ApiError } from './errors'
import { HttpClient } from './http'
import { Session } from './session'
import { USER, empty, fakeFetch, json, jwt, memoryStorage, type Call } from './testing'

const BASE = 'http://srv'

function setup(handler: (call: Call) => Response | Promise<Response>) {
  const { fetch, calls } = fakeFetch(handler)
  const storage = memoryStorage('refresh-0')
  const session = new Session({ baseUrl: () => BASE, storage, fetch })
  const http = new HttpClient({ baseUrl: () => BASE, session, fetch })
  return { http, session, calls, storage }
}

function refreshResponse(n: number): Response {
  return json(200, { accessToken: `fresh-${n}`, refreshToken: `refresh-${n}`, user: USER })
}

describe('HttpClient', () => {
  it('retries once after refresh', async () => {
    const { http, session, calls } = setup((call) => {
      if (call.url === `${BASE}/api/auth/refresh`) return refreshResponse(1)
      return call.headers['authorization'] === 'Bearer fresh-1'
        ? json(200, { ok: true })
        : json(401, { code: 'INVALID_TOKEN', message: 'expired' })
    })
    session.accessToken = 'stale'

    const result = await http.get<{ ok: boolean }>('/api/me')

    expect(result).toEqual({ ok: true })
    const meCalls = calls.filter((c) => c.url === `${BASE}/api/me`)
    expect(meCalls.map((c) => c.headers['authorization'])).toEqual(['Bearer stale', 'Bearer fresh-1'])
  })

  it('concurrent 401s share one refresh', async () => {
    let release: () => void = () => {}
    const gate = new Promise<void>((r) => (release = r))
    const { http, session, calls } = setup(async (call) => {
      if (call.url === `${BASE}/api/auth/refresh`) {
        await gate
        return refreshResponse(1)
      }
      return call.headers['authorization'] === 'Bearer fresh-1'
        ? json(200, { url: call.url })
        : json(401, { code: 'INVALID_TOKEN', message: 'expired' })
    })
    session.accessToken = 'stale'

    const all = Promise.all([http.get('/api/a'), http.get('/api/b'), http.get('/api/c')])
    await vi.waitFor(() => expect(calls.filter((c) => c.headers['authorization'] === 'Bearer stale')).toHaveLength(3))
    release()
    const results = await all

    expect(results).toHaveLength(3)
    expect(calls.filter((c) => c.url === `${BASE}/api/auth/refresh`)).toHaveLength(1)
  })

  it('refresh failure logs out', async () => {
    const { http, session, calls, storage } = setup((call) =>
      call.url === `${BASE}/api/auth/refresh`
        ? json(401, { code: 'INVALID_TOKEN', message: 'gone' })
        : json(401, { code: 'INVALID_TOKEN', message: 'expired' })
    )
    session.accessToken = 'stale'
    session.user = USER
    const onChange = vi.fn()
    session.onChange(onChange)

    const error = await http.get('/api/me').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect((error as ApiError).code).toBe('INVALID_TOKEN')
    expect(session.user).toBeNull()
    expect(onChange).toHaveBeenCalled()
    expect(storage.cleared).toBe(1)
    expect(calls.filter((c) => c.url === `${BASE}/api/me`)).toHaveLength(1)
    expect(calls.filter((c) => c.url === `${BASE}/api/auth/refresh`)).toHaveLength(1)
  })

  it('network error', async () => {
    const { http } = setup(() => {
      throw new TypeError('Failed to fetch')
    })

    const error = await http.get('/api/tracks').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 0, code: 'NETWORK' })
  })

  it('error body', async () => {
    const { http } = setup(() => json(409, { code: 'VERSION_CONFLICT', message: 'Плейлист було змінено' }))

    const error = await http
      .patch('/api/playlists/p1/items', { version: 1, operations: [] })
      .catch((e: unknown) => e)

    expect(error).toMatchObject({ status: 409, code: 'VERSION_CONFLICT', message: 'Плейлист було змінено' })
  })

  it('204 resolves to undefined and query params are encoded', async () => {
    const { http, calls, session } = setup(() => empty(204))
    session.accessToken = jwt(600)

    await expect(http.get('/api/search', { q: 'тест рок', page: 0, genre: undefined })).resolves.toBeUndefined()
    expect(calls[0]?.url).toBe(`${BASE}/api/search?q=%D1%82%D0%B5%D1%81%D1%82+%D1%80%D0%BE%D0%BA&page=0`)
    expect(calls[0]?.headers['authorization']).toBe(`Bearer ${session.accessToken}`)
  })
})
