import { resolve } from 'node:path'

/**
 * Files the page may open through `resonance-local://`: only those the user added (scanned folders, picked or
 * dropped files). Anything else — a crafted URL to `C:\Windows\…` — is refused.
 */
export class AllowList {
  private readonly paths = new Set<string>()

  add(paths: string[]): void {
    paths.forEach((p) => this.paths.add(normalize(p)))
  }

  has(path: string): boolean {
    return this.paths.has(normalize(path))
  }
}

/** Windows paths are case-insensitive. */
function normalize(path: string): string {
  const full = resolve(path)
  return process.platform === 'win32' ? full.toLowerCase() : full
}
