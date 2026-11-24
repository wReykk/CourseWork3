/** Test helpers for the api module: a scripted fetch and JWTs with a chosen expiry. */

export interface Call {
  method: string
  url: string
  headers: Record<string, string>
  body: unknown
}

export type Handler = (call: Call) => Response | Promise<Response>

export function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })
}

export function empty(status: number): Response {
  return new Response(null, { status })
}

/** A fetch that records every call and answers through `handler`. */
export function fakeFetch(handler: Handler): { fetch: typeof fetch; calls: Call[] } {
  const calls: Call[] = []
  const fn = async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const headers: Record<string, string> = {}
    new Headers(init?.headers).forEach((v, k) => (headers[k] = v))
    let body: unknown = init?.body ?? null
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body)
      } catch {
        // plain text body
      }
    }
    const call = { method: init?.method ?? 'GET', url: String(input), headers, body }
    calls.push(call)
    return handler(call)
  }
  return { fetch: fn as typeof fetch, calls }
}

function base64url(text: string): string {
  return btoa(text).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** An unsigned JWT whose `exp` is `secondsFromNow` after `nowMs`. */
export function jwt(secondsFromNow: number, nowMs = Date.now(), name = 'a'): string {
  const exp = Math.floor(nowMs / 1000) + secondsFromNow
  return `${base64url('{"alg":"none"}')}.${base64url(JSON.stringify({ sub: name, exp }))}.sig`
}

export const USER = { id: 'u1', username: 'Слухач', email: 'l@test.com', role: 'LISTENER' as const }

export function memoryStorage(initial: string | null = null) {
  let value = initial
  return {
    saved: [] as string[],
    cleared: 0,
    async load(): Promise<string | null> {
      return value
    },
    async save(token: string): Promise<void> {
      value = token
      this.saved.push(token)
    },
    async clear(): Promise<void> {
      value = null
      this.cleared++
    }
  }
}
