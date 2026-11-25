/**
 * Local files are played through our own `resonance-local://` scheme, never `file://`: the main process checks
 * each request against the files the user actually added. The whole path is one encoded segment, so spaces,
 * `#`, `%`, backslashes and Cyrillic survive.
 */
export const LOCAL_SCHEME = 'resonance-local'
const PREFIX = `${LOCAL_SCHEME}://file/`

export function localUrl(path: string): string {
  return PREFIX + encodeURIComponent(path)
}

/** The file path of a `resonance-local://` URL, or null when the URL is not one. */
export function parseLocalUrl(url: string): string | null {
  if (!url.startsWith(PREFIX)) {
    return null
  }
  const encoded = url.slice(PREFIX.length).split(/[?#]/)[0] ?? ''
  try {
    return decodeURIComponent(encoded)
  } catch {
    return null
  }
}
