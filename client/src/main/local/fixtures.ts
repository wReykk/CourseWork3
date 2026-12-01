import { copyFile, mkdtemp } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

/** The server's audio fixtures, used in place (never copied into the client). */
export const AUDIO = resolve(import.meta.dirname, '../../../../server/src/test/resources/audio')

export function fixture(name: string): string {
  return join(AUDIO, name)
}

/** Copies fixtures into a fresh temp folder under new names: `{ 'Пісня #1.wav': 'sine.wav' }`. */
export async function tempCopies(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'resonance-local-'))
  for (const [target, source] of Object.entries(files)) {
    await copyFile(fixture(source), join(dir, target))
  }
  return dir
}
