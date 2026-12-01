import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { localUrl, parseLocalUrl } from '@shared/localUrl'
import { AllowList } from './allowList'
import { handleLocalRequest } from './protocol'
import { tempCopies } from './fixtures'

const NAME = 'Пісня #1 100%.wav'
let path: string
let size: number
let bytes: Buffer
let allow: AllowList

beforeAll(async () => {
  const dir = await tempCopies({ [NAME]: 'sine.wav' })
  path = join(dir, NAME)
  size = (await stat(path)).size
  bytes = await readFile(path)
  allow = new AllowList()
  allow.add([path])
})

function request(range?: string, target = path): Request {
  return new Request(localUrl(target), { headers: range ? { Range: range } : {} })
}

async function body(response: Response): Promise<Buffer> {
  return Buffer.from(await response.arrayBuffer())
}

describe('resonance-local protocol', () => {
  it('url roundtrip keeps the path', () => {
    expect(localUrl(path).startsWith('resonance-local://file/')).toBe(true)
    expect(parseLocalUrl(localUrl(path))).toBe(path)
  })

  it('first 100 bytes', async () => {
    const response = await handleLocalRequest(request('bytes=0-99'), allow)

    expect(response.status).toBe(206)
    expect(response.headers.get('Content-Range')).toBe(`bytes 0-99/${size}`)
    expect(await body(response)).toEqual(bytes.subarray(0, 100))
  })

  it('suffix range', async () => {
    const response = await handleLocalRequest(request('bytes=-10'), allow)

    expect(response.status).toBe(206)
    expect(await body(response)).toEqual(bytes.subarray(size - 10))
  })

  it('open-ended range', async () => {
    const response = await handleLocalRequest(request('bytes=100-'), allow)

    expect(response.headers.get('Content-Range')).toBe(`bytes 100-${size - 1}/${size}`)
    expect((await body(response)).length).toBe(size - 100)
  })

  it('start beyond the file → 416', async () => {
    const response = await handleLocalRequest(request(`bytes=${size}-`), allow)

    expect(response.status).toBe(416)
    expect(response.headers.get('Content-Range')).toBe(`bytes */${size}`)
  })

  it('no range → whole file', async () => {
    const response = await handleLocalRequest(request(), allow)

    expect(response.status).toBe(200)
    expect(response.headers.get('Accept-Ranges')).toBe('bytes')
    expect(response.headers.get('Content-Type')).toBe('audio/wav')
    // The page (file:// origin) reads the audio through Web Audio, which needs a CORS-clean response.
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe('*')
    expect((await body(response)).length).toBe(size)
  })

  it('path not in the allow list → 403', async () => {
    const response = await handleLocalRequest(request(undefined, join(path, '..', 'other.wav')), allow)

    expect(response.status).toBe(403)
  })

  it('allowed but deleted → 404', async () => {
    const gone = join(path, '..', 'gone.wav')
    allow.add([gone])

    const response = await handleLocalRequest(request(undefined, gone), allow)

    expect(response.status).toBe(404)
  })
})
