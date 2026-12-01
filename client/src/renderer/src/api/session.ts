import { ApiError, errorFromResponse, send } from './errors'
import type { AuthResponse, UserDto } from './types'

/** Where the refresh token lives between launches (main process, encrypted — `window.resonance.session`). */
export interface RefreshTokenStorage {
  load(): Promise<string | null>
  save(token: string): Promise<void>
  clear(): Promise<void>
}

export interface SessionOptions {
  baseUrl: () => string
  storage: RefreshTokenStorage
  fetch?: typeof fetch
  now?: () => number
}

/** Renew the access token when less than this is left, so a stream URL built now stays valid a bit longer. */
const RENEW_BEFORE_MS = 60_000

/**
 * Who is logged in and with which tokens. The access token lives only in memory; the refresh token is kept by
 * the main process. `refresh()` is single-flight: concurrent callers share one request, because the server's
 * refresh token is one-time and a second parallel refresh would be rejected.
 */
export class Session {
  accessToken: string | null = null
  user: UserDto | null = null

  private refreshToken: string | null = null
  private refreshing: Promise<void> | null = null
  private readonly listeners = new Set<() => void>()
  private readonly fetchFn: typeof fetch
  private readonly now: () => number

  constructor(private readonly options: SessionOptions) {
    this.fetchFn = options.fetch ?? ((...args) => fetch(...args))
    this.now = options.now ?? Date.now
  }

  async login(email: string, password: string): Promise<void> {
    await this.authenticate('/api/auth/login', { email, password })
  }

  async register(username: string, email: string, password: string): Promise<void> {
    await this.authenticate('/api/auth/register', { username, email, password })
  }

  /** True when a stored refresh token still works; NETWORK errors propagate (the token is kept for later). */
  async restore(): Promise<boolean> {
    this.refreshToken = await this.options.storage.load()
    if (!this.refreshToken) {
      return false
    }
    try {
      await this.refresh()
      return true
    } catch (e) {
      if (e instanceof ApiError && e.code !== 'NETWORK') {
        return false
      }
      throw e
    }
  }

  refresh(): Promise<void> {
    this.refreshing ??= this.doRefresh().finally(() => {
      this.refreshing = null
    })
    return this.refreshing
  }

  /** The access token, renewed first if it expires within a minute (for URLs that cannot retry on 401). */
  async freshAccessToken(): Promise<string> {
    const token = this.accessToken
    if (!token || expiresAt(token) - this.now() < RENEW_BEFORE_MS) {
      await this.refresh()
    }
    if (!this.accessToken) {
      throw new ApiError(401, 'INVALID_TOKEN', 'Сеанс завершено. Увійдіть знову')
    }
    return this.accessToken
  }

  /** Forgets the session locally even when the server cannot be reached. */
  async logout(): Promise<void> {
    const token = this.refreshToken
    if (token) {
      try {
        await send(this.fetchFn, this.url('/api/auth/logout'), jsonInit({ refreshToken: token }))
      } catch {
        // offline: the token simply expires on the server
      }
    }
    await this.forget()
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private async doRefresh(): Promise<void> {
    this.refreshToken ??= await this.options.storage.load()
    if (!this.refreshToken) {
      await this.forget()
      throw new ApiError(401, 'INVALID_TOKEN', 'Сеанс завершено. Увійдіть знову')
    }
    try {
      await this.authenticate('/api/auth/refresh', { refreshToken: this.refreshToken })
    } catch (e) {
      if (e instanceof ApiError && e.code !== 'NETWORK') {
        await this.forget()
      }
      throw e
    }
  }

  private async authenticate(path: string, body: unknown): Promise<void> {
    const response = await send(this.fetchFn, this.url(path), jsonInit(body))
    if (!response.ok) {
      throw await errorFromResponse(response)
    }
    const auth = (await response.json()) as AuthResponse
    this.accessToken = auth.accessToken
    this.refreshToken = auth.refreshToken
    this.user = auth.user
    await this.options.storage.save(auth.refreshToken)
    this.emit()
  }

  private async forget(): Promise<void> {
    this.accessToken = null
    this.refreshToken = null
    this.user = null
    await this.options.storage.clear()
    this.emit()
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb())
  }

  private url(path: string): string {
    return this.options.baseUrl() + path
  }
}

function jsonInit(body: unknown): RequestInit {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}

/** `exp` of a JWT in milliseconds; an unreadable token counts as already expired. */
function expiresAt(token: string): number {
  try {
    const payload = token.split('.')[1] ?? ''
    const text = atob(payload.replace(/-/g, '+').replace(/_/g, '/'))
    const exp = (JSON.parse(text) as { exp?: unknown }).exp
    return typeof exp === 'number' ? exp * 1000 : 0
  } catch {
    return 0
  }
}
