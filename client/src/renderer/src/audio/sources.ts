import { ApiError } from '@renderer/api/errors'
import { localUrl } from '@shared/localUrl'
import type { PlayableItem } from './types'

/**
 * The URL `<audio>` should load. A stream URL carries the token as `?token=` (an audio element cannot send
 * headers), so the token is renewed first if it is about to expire.
 */
export async function resolveSource(
  item: PlayableItem,
  session: { freshAccessToken(): Promise<string> },
  baseUrl: string
): Promise<string> {
  if (item.kind === 'LOCAL') {
    return localUrl(item.track.path)
  }
  const file = item.track.files[0]
  if (!file) {
    throw new ApiError(0, 'NO_AUDIO', 'У треку немає аудіофайлу')
  }
  const token = await session.freshAccessToken()
  return `${baseUrl}/api/stream/${file.id}?token=${encodeURIComponent(token)}`
}
