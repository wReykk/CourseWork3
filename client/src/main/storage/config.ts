import { join } from 'node:path'
import { LEGACY_LIBRARY, type AppConfig, type LocalLibraryPrefs } from '@shared/bridge'
import type { LocalTrackEdit } from '@shared/types'
import { readJson, writeAtomic } from './files'

export const DEFAULT_CONFIG: AppConfig = Object.freeze({
  serverUrl: 'http://localhost:8080',
  theme: 'light',
  cachedPresets: [],
  libraries: {},
  lastLibraryOwner: null
}) as AppConfig

const FILE = 'config.json'

/** Settings from `<dir>/config.json`; a missing or damaged file, or a field of the wrong type, gives defaults. */
export async function readConfig(dir: string): Promise<AppConfig> {
  const raw = await readJson(join(dir, FILE))
  const stored = raw !== null && typeof raw === 'object' ? (raw as Record<string, unknown>) : {}
  return {
    serverUrl: typeof stored['serverUrl'] === 'string' ? stored['serverUrl'] : DEFAULT_CONFIG.serverUrl,
    theme: stored['theme'] === 'dark' || stored['theme'] === 'light' ? stored['theme'] : DEFAULT_CONFIG.theme,
    cachedPresets: Array.isArray(stored['cachedPresets'])
      ? (stored['cachedPresets'] as AppConfig['cachedPresets'])
      : [],
    libraries: libraries(stored),
    lastLibraryOwner: typeof stored['lastLibraryOwner'] === 'string' ? stored['lastLibraryOwner'] : null
  }
}

/** Per-account libraries; the single shared library of an older version becomes the legacy library. */
function libraries(stored: Record<string, unknown>): Record<string, LocalLibraryPrefs> {
  const raw = stored['libraries']
  const result: Record<string, LocalLibraryPrefs> = {}
  if (raw !== null && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const [owner, value] of Object.entries(raw as Record<string, unknown>)) {
      if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
        const v = value as Record<string, unknown>
        result[owner] = { paths: stringArray(v['paths']), edits: localEdits(v['edits']), removed: stringArray(v['removed']) }
      }
    }
  }
  const legacy = ['localFolders', 'localEdits', 'localRemoved'].some((key) => key in stored)
  if (legacy && Object.keys(result).length === 0) {
    result[LEGACY_LIBRARY] = {
      paths: stringArray(stored['localFolders']),
      edits: localEdits(stored['localEdits']),
      removed: stringArray(stored['localRemoved'])
    }
  }
  return result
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
