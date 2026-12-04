import { readFile, rm } from 'node:fs/promises'
import { join } from 'node:path'
import type { SessionBridge } from '@shared/bridge'
import { writeAtomic } from './files'

/** The part of Electron's `safeStorage` we use; injected so the store can be tested without Electron. */
export interface SafeStorage {
  isEncryptionAvailable(): boolean
  encryptString(plain: string): Buffer
  decryptString(encrypted: Buffer): string
}

const FILE = 'session.bin'

/**
 * Keeps the refresh token in `<dir>/session.bin`, encrypted with the OS key store (DPAPI on Windows). Without
 * OS encryption the token is never written in clear text: the user simply logs in again next launch.
 */
export function createSessionStore(dir: string, safeStorage: SafeStorage): SessionBridge {
  const path = join(dir, FILE)
  return {
    async load() {
      if (!safeStorage.isEncryptionAvailable()) {
        return null
      }
      try {
        return safeStorage.decryptString(await readFile(path))
      } catch {
        return null
      }
    },
    async save(token) {
      if (safeStorage.isEncryptionAvailable()) {
        await writeAtomic(path, safeStorage.encryptString(token))
      }
    },
    async clear() {
      await rm(path, { force: true })
    }
  }
}
