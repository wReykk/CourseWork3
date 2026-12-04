import { describe, expect, it } from 'vitest'
import { ApiError } from './errors'
import { Session } from './session'
import { USER, empty, fakeFetch, json, jwt, memoryStorage } from './testing'

const BASE = 'http://srv'
const NOW = Date.UTC(2026, 11, 1, 12, 0, 0)

describe('Session', () => {
  it('freshAccessToken refreshes near expiry', async () => {
    let refreshes = 0
    const { fetch } = fakeFetch(() => {
      refreshes++
      return json(200, { accessToken: jwt(900, NOW, 'new'), refreshToken: 'r2', user: USER })
    })
    const session = new Session({ baseUrl: () => BASE, storage: memoryStorage('r1'), fetch, now: () => NOW })

    session.accessToken = jwt(30, NOW)
    const renewed = await session.freshAccessToken()
    expect(refreshes).toBe(1)
    expect(renewed).toBe(jwt(900, NOW, 'new'))

    session.accessToken = jwt(600, NOW)
    const kept = await session.freshAccessToken()
    expect(refreshes).toBe(1)
    expect(kept).toBe(jwt(600, NOW))
  })

  it('login stores refresh token', async () => {
    const { fetch, calls } = fakeFetch((call) =>
      call.url.endsWith('/login') ? json(200, { accessToken: 'a1', refreshToken: 'r1', user: USER }) : empty(204)
    )
    const storage = memoryStorage()
    const session = new Session({ baseUrl: () => BASE, storage, fetch })

    await session.login('l@test.com', 'correct-horse-battery')

    expect(storage.saved).toEqual(['r1'])
    expect(session.user).toEqual(USER)
    expect(session.accessToken).toBe('a1')
    expect(calls[0]).toMatchObject({
      method: 'POST',
      url: `${BASE}/api/auth/login`,
      body: { email: 'l@test.com', password: 'correct-horse-battery' }
    })
  })

  it('register stores refresh token', async () => {
    const { fetch, calls } = fakeFetch(() => json(201, { accessToken: 'a1', refreshToken: 'r1', user: USER }))
    const storage = memoryStorage()
    const session = new Session({ baseUrl: () => BASE, storage, fetch })

    await session.register('Слухач', 'l@test.com', 'correct-horse-battery')

    expect(storage.saved).toEqual(['r1'])
    expect(calls[0]).toMatchObject({ url: `${BASE}/api/auth/register`, body: { username: 'Слухач' } })
  })

  it('logout calls server and clears storage', async () => {
    const { fetch, calls } = fakeFetch((call) =>
      call.url.endsWith('/login') ? json(200, { accessToken: 'a1', refreshToken: 'r1', user: USER }) : empty(204)
    )
    const storage = memoryStorage()
    const session = new Session({ baseUrl: () => BASE, storage, fetch })
    await session.login('l@test.com', 'pw')

    await session.logout()

    expect(calls[1]).toMatchObject({ method: 'POST', url: `${BASE}/api/auth/logout`, body: { refreshToken: 'r1' } })
    expect(storage.cleared).toBe(1)
    expect(session.user).toBeNull()
    expect(session.accessToken).toBeNull()
  })

  it('logout clears even if server is down', async () => {
    let up = true
    const { fetch } = fakeFetch(() => {
      if (!up) throw new TypeError('Failed to fetch')
      return json(200, { accessToken: 'a1', refreshToken: 'r1', user: USER })
    })
    const storage = memoryStorage()
    const session = new Session({ baseUrl: () => BASE, storage, fetch })
    await session.login('l@test.com', 'pw')
    up = false

    await session.logout()

    expect(storage.cleared).toBe(1)
    expect(session.user).toBeNull()
  })

  it('wrong password surfaces server error', async () => {
    const { fetch } = fakeFetch(() => json(401, { code: 'INVALID_CREDENTIALS', message: 'Невірний email або пароль' }))
    const session = new Session({ baseUrl: () => BASE, storage: memoryStorage(), fetch })

    const error = await session.login('x@test.com', 'bad').catch((e: unknown) => e)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 401, code: 'INVALID_CREDENTIALS' })
  })

  it('restore without stored token is false', async () => {
    const { fetch, calls } = fakeFetch(() => empty(500))
    const session = new Session({ baseUrl: () => BASE, storage: memoryStorage(), fetch })

    await expect(session.restore()).resolves.toBe(false)
    expect(calls).toHaveLength(0)
  })

  it('restore with stored token refreshes and saves the new one', async () => {
    const { fetch, calls } = fakeFetch(() => json(200, { accessToken: 'a2', refreshToken: 'r2', user: USER }))
    const storage = memoryStorage('r1')
    const session = new Session({ baseUrl: () => BASE, storage, fetch })

    await expect(session.restore()).resolves.toBe(true)
    expect(calls[0]).toMatchObject({ url: `${BASE}/api/auth/refresh`, body: { refreshToken: 'r1' } })
    expect(storage.saved).toEqual(['r2'])
    expect(session.user).toEqual(USER)
  })

  it('restore with a revoked token is false and forgets it', async () => {
    const { fetch } = fakeFetch(() => json(401, { code: 'INVALID_TOKEN', message: 'gone' }))
    const storage = memoryStorage('r1')
    const session = new Session({ baseUrl: () => BASE, storage, fetch })

    await expect(session.restore()).resolves.toBe(false)
    expect(storage.cleared).toBe(1)
  })

  it('restore while server is down keeps the stored token', async () => {
    const { fetch } = fakeFetch(() => {
      throw new TypeError('Failed to fetch')
    })
    const storage = memoryStorage('r1')
    const session = new Session({ baseUrl: () => BASE, storage, fetch })

    await expect(session.restore()).rejects.toMatchObject({ code: 'NETWORK' })
    expect(storage.cleared).toBe(0)
  })
})
