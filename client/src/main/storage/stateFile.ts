import { join } from 'node:path'
import type { PlayerSnapshot } from '@shared/bridge'
import { readJson, writeAtomic } from './files'

const FILE = 'state.json'

/** The last saved player snapshot, or null when there is none or the file is damaged. */
export async function readState(dir: string): Promise<PlayerSnapshot | null> {
  const raw = await readJson(join(dir, FILE))
  return raw !== null && typeof raw === 'object' && !Array.isArray(raw) ? (raw as PlayerSnapshot) : null
}

export async function writeState(dir: string, snapshot: PlayerSnapshot): Promise<void> {
  await writeAtomic(join(dir, FILE), JSON.stringify(snapshot))
}
