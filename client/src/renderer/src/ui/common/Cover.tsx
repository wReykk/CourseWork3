import { useEffect, useState } from 'react'
import { useServices } from '@renderer/store/services'

/**
 * Album cover from the server. The server gives a relative path; the image needs the server address and the
 * token in the URL (an <img> cannot send headers). Without a cover — a quiet placeholder with the initial.
 */
export function Cover({ url, title, size = 48 }: { url: string | null | undefined; title: string; size?: number }) {
  const { session, serverUrl } = useServices()
  // The resolved image URL is kept together with the cover path it belongs to.
  const [resolved, setResolved] = useState<{ url: string; src: string } | null>(null)
  const [failedUrl, setFailedUrl] = useState<string | null>(null)

  useEffect(() => {
    if (!url) return
    let alive = true
    session
      .freshAccessToken()
      .then((token) => alive && setResolved({ url, src: `${serverUrl()}${url}?token=${encodeURIComponent(token)}` }))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [url, session, serverUrl])

  const src = url && resolved?.url === url ? resolved.src : null
  const failed = failedUrl !== null && failedUrl === url

  const style = { width: size, height: size }
  if (!src || failed) {
    return (
      <span className="cover cover--empty" style={style} aria-hidden="true">
        {title.trim().charAt(0).toUpperCase()}
      </span>
    )
  }
  return <img className="cover" style={style} src={src} alt="" onError={() => setFailedUrl(url ?? null)} />
}
