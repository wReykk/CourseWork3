import { join } from 'node:path'
import type { AppConfig } from '@shared/bridge'
import type { LocalTrackEdit } from '@shared/types'
import { readJson, writeAtomic } from './files'

export const DEFAULT_CONFIG: AppConfig = Object.freeze({
  serverUrl: 'http://localhost:8080',
  theme: 'light',
  localFolders: [],
  cachedPresets: [],
  localEdits: {},
  localRemoved: []
}) as AppConfig

const FILE = 'config.json'

/** Settings from `<dir>/config.json`; a missing or damaged file, or a field of the wrong type, gives defaults. */
export async function readConfig(dir: string): Promise<AppConfig> {
  const raw = await readJson(join(dir, FILE))
  const stored = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    serverUrl: typeof stored['serverUrl'] === 'string' ? stored['serverUrl'] : DEFAULT_CONFIG.serverUrl,
    theme: stored['theme'] === 'dark' || stored['theme'] === 'light' ? stored['theme'] : DEFAULT_CONFIG.theme,
    localFolders: stringArray(stored['localFolders']),
    cachedPresets: Array.isArray(stored['cachedPresets'])
      ? (stored['cachedPresets'] as AppConfig['cachedPresets'])
      : [],
    localEdits: localEdits(stored['localEdits']),
    localRemoved: stringArray(stored['localRemoved'])
  }
}

export async function updateConfig(dir: string, patch: Partial<AppConfig>): Promise<AppConfig> {
  const next = { ...(await readConfig(dir)), ...patch }
  await writeAtomic(join(dir, FILE), JSON.stringify(next, null, 2))
  return next
}

function stringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []
}

function localEdits(value: unknown): Record<string, LocalTrackEdit> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return {}
  const edits: Record<string, LocalTrackEdit> = {}
  for (const [path, edit] of Object.entries(value as Record<string, unknown>)) {
    if (edit === null || typeof edit !== 'object') continue
    const { title, artist, album } = edit as Record<string, unknown>
    if (typeof title === 'string' && typeof artist === 'string' && (typeof album === 'string' || album === null)) {
      edits[path] = { title, artist, album }
    }
  }
  return edits
}
