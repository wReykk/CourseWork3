import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { parseLocalUrl } from '@shared/localUrl'
import type { AllowList } from './allowList'
import { MIME, detectFileFormat } from './formatDetector'

/**
 * Serves `resonance-local://file/<path>` like an HTTP server serves a file: whole (200) or a byte range (206),
 * so `<audio>` can seek. Only files from the allow list are served.
 */
export async function handleLocalRequest(request: Request, allow: AllowList): Promise<Response> {
  const path = parseLocalUrl(request.url)
  if (!path) {
    return new Response(null, { status: 400 })
  }
  if (!allow.has(path)) {
    return new Response(null, { status: 403 })
  }
  let size: number
  try {
    const info = await stat(path)
    if (!info.isFile()) {
      return new Response(null, { status: 404 })
    }
    size = info.size
  } catch {
    return new Response(null, { status: 404 })
  }

  const format = await detectFileFormat(path).catch(() => null)
  const headers: Record<string, string> = {
    'Accept-Ranges': 'bytes',
    // The page is a file:// origin; Web Audio (equalizer) only processes CORS-clean media.
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Expose-Headers': 'Content-Range, Accept-Ranges, Content-Length',
    'Content-Type': format ? MIME[format] : 'application/octet-stream'
  }
  const rangeHeader = request.headers.get('Range')
  if (!rangeHeader) {
    return new Response(stream(path, 0, size - 1), {
      status: 200,
      headers: { ...headers, 'Content-Length': String(size) }
    })
  }
  const range = parseRange(rangeHeader, size)
  if (!range) {
    return new Response(null, { status: 416, headers: { ...headers, 'Content-Range': `bytes */${size}` } })
  }
  const [start, end] = range
  return new Response(stream(path, start, end), {
    status: 206,
    headers: {
      ...headers,
      'Content-Range': `bytes ${start}-${end}/${size}`,
      'Content-Length': String(end - start + 1)
    }
  })
}

/** `bytes=a-b`, `bytes=a-`, `bytes=-n` (first range only); null when it cannot be satisfied. */
export function parseRange(header: string, size: number): [number, number] | null {
  const match = /^bytes=(\d*)-(\d*)/.exec(header.trim())
  if (!match || (match[1] === '' && match[2] === '') || size === 0) {
    return null
  }
  const [, from = '', to = ''] = match
  if (from === '') {
    const suffix = Number(to)
    return suffix > 0 ? [Math.max(size - suffix, 0), size - 1] : null
  }
  const start = Number(from)
  const end = to === '' ? size - 1 : Math.min(Number(to), size - 1)
  return start < size && start <= end ? [start, end] : null
}

function stream(path: string, start: number, end: number): ReadableStream<Uint8Array> {
  return Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream<Uint8Array>
}
