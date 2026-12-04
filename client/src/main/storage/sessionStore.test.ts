import { mkdtemp, readFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { beforeEach, describe, expect, it } from 'vitest'
import { createSessionStore, type SafeStorage } from './sessionStore'

let dir: string

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'resonance-session-'))
})

/** Reversible stand-in for Electron's safeStorage: XOR, so the token never appears as is. */
const fakeSafeStorage: SafeStorage = {
  isEncryptionAvailable: () => true,
  encryptString: (s) => Buffer.from(Buffer.from(s, 'utf8').map((b) => b ^ 0x5a)),
  decryptString: (b) => Buffer.from(b.map((x) => x ^ 0x5a)).toString('utf8')
}

const TOKEN = 'refresh-token-secret-123'

describe('session store', () => {
  it('encrypts', async () => {
    const store = createSessionStore(dir, fakeSafeStorage)

    await store.save(TOKEN)

    const raw = await readFile(join(dir, 'session.bin'))
    expect(raw.toString('utf8')).not.toContain(TOKEN)
    await expect(store.load()).resolves.toBe(TOKEN)
  })

  it('clear removes the token', async () => {
    const store = createSessionStore(dir, fakeSafeStorage)
    await store.save(TOKEN)

    await store.clear()

    await expect(store.load()).resolves.toBeNull()
    expect(existsSync(join(dir, 'session.bin'))).toBe(false)
  })

  it('no encryption available → token is not written', async () => {
    const store = createSessionStore(dir, { ...fakeSafeStorage, isEncryptionAvailable: () => false })

    await store.save(TOKEN)

    expect(existsSync(join(dir, 'session.bin'))).toBe(false)
    await expect(store.load()).resolves.toBeNull()
  })

  it('undecryptable file → null', async () => {
    const store = createSessionStore(dir, {
      ...fakeSafeStorage,
      decryptString: () => {
        throw new Error('bad key')
      }
    })
    await store.save(TOKEN)

    await expect(store.load()).resolves.toBeNull()
  })
})
