/**
 * Every failure of a server call. `code` is the server's error code (docs/api.md, «Ошибки»), the client branches on
 * it; `message` is already Ukrainian and can be shown to the user. A request that never reached the server is
 * `status 0, code 'NETWORK'`.
 */
export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }

  static network(): ApiError {
    return new ApiError(0, 'NETWORK', 'Сервер недоступний')
  }
}

/** Reads the server's `{code, message}` body; anything else becomes a generic error with the HTTP status. */
export async function errorFromResponse(response: Response): Promise<ApiError> {
  try {
    const body = (await response.json()) as { code?: unknown; message?: unknown }
    if (typeof body.code === 'string') {
      const message = typeof body.message === 'string' ? body.message : body.code
      return new ApiError(response.status, body.code, message)
    }
  } catch {
    // not JSON
  }
  return new ApiError(response.status, `HTTP_${response.status}`, `Помилка сервера (${response.status})`)
}

/** `fetch` that turns "could not connect" into ApiError NETWORK. */
export async function send(fetchFn: typeof fetch, url: string, init: RequestInit): Promise<Response> {
  try {
    return await fetchFn(url, init)
  } catch (e) {
    if (e instanceof DOMException && e.name === 'AbortError') {
      throw e
    }
    throw ApiError.network()
  }
}
