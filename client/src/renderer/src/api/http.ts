import { ApiError, errorFromResponse, send } from './errors'
import type { Session } from './session'

export type Query = Record<string, string | number | boolean | null | undefined>

export interface HttpClientOptions {
  baseUrl: () => string
  session: Session
  fetch?: typeof fetch
}

/**
 * JSON calls to the server with the access token. On `401 INVALID_TOKEN` it refreshes the session once and
 * repeats the request; if the token was already renewed by a parallel request, it just repeats.
 */
export class HttpClient {
  private readonly fetchFn: typeof fetch

  constructor(private readonly options: HttpClientOptions) {
    this.fetchFn = options.fetch ?? ((...args) => fetch(...args))
  }

  get<T>(path: string, query?: Query): Promise<T> {
    return this.request<T>('GET', withQuery(path, query))
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('POST', path, body)
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PUT', path, body)
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>('PATCH', path, body)
  }

  async del(path: string): Promise<void> {
    await this.request<void>('DELETE', path)
  }

  upload<T>(path: string, form: FormData): Promise<T> {
    return this.request<T>('POST', path, form)
  }

  /** For non-JSON answers such as the M3U export. */
  text(path: string): Promise<string> {
    return this.request<string>('GET', path, undefined, true)
  }

  private async request<T>(method: string, path: string, body?: unknown, asText = false): Promise<T> {
    const usedToken = this.options.session.accessToken
    let response = await this.send(method, path, body, usedToken)
    if (response.status === 401) {
      const error = await errorFromResponse(response)
      if (error.code !== 'INVALID_TOKEN') {
        throw error
      }
      if (this.options.session.accessToken === usedToken) {
        try {
          await this.options.session.refresh()
        } catch (e) {
          throw e instanceof ApiError && e.code === 'NETWORK' ? e : error
        }
      }
      response = await this.send(method, path, body, this.options.session.accessToken)
    }
    if (!response.ok) {
      throw await errorFromResponse(response)
    }
    if (response.status === 204) {
      return undefined as T
    }
    if (asText) {
      return (await response.text()) as T
    }
    const type = response.headers.get('Content-Type') ?? ''
    return (type.includes('json') ? await response.json() : await response.text()) as T
  }

  private send(method: string, path: string, body: unknown, token: string | null): Promise<Response> {
    const headers: Record<string, string> = {}
    if (token) {
      headers['Authorization'] = `Bearer ${token}`
    }
    let payload: BodyInit | undefined
    if (body instanceof FormData) {
      payload = body
    } else if (body !== undefined) {
      headers['Content-Type'] = 'application/json'
      payload = JSON.stringify(body)
    }
    return send(this.fetchFn, this.options.baseUrl() + path, { method, headers, body: payload })
  }
}

function withQuery(path: string, query?: Query): string {
  if (!query) {
    return path
  }
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== null) {
      params.append(key, String(value))
    }
  }
  const qs = params.toString()
  return qs ? `${path}?${qs}` : path
}
