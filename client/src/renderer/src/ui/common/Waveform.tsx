import { useMemo } from 'react'

/**
 * The app's signature: a row of bars whose heights follow a decaying resonance curve. Used as the seek bar of
 * the player and as the emblem on the login screen. `progress` (0..1) colours the played part.
 */
export function Waveform({
  bars = 64,
  progress = 0,
  seed = 1,
  onSeek,
  label
}: {
  bars?: number
  progress?: number
  seed?: number
  onSeek?: (fraction: number) => void
  label?: string
}) {
  const heights = useMemo(() => resonanceShape(bars, seed), [bars, seed])
  const played = Math.round(Math.min(Math.max(progress, 0), 1) * bars)

  const content = heights.map((h, i) => (
    <span
      key={i}
      className={i < played ? 'wave__bar wave__bar--played' : 'wave__bar'}
      style={{ height: `${Math.round(h * 100)}%` }}
    />
  ))

  if (!onSeek) {
    return <div className="wave">{content}</div>
  }
  return (
    <div
      className="wave wave--interactive"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      onClick={(e) => {
        const rect = e.currentTarget.getBoundingClientRect()
        onSeek(rect.width > 0 ? (e.clientX - rect.left) / rect.width : 0)
      }}
    >
      {content}
    </div>
  )
}

/** Heights in 0.18..1: two beating sine waves under a soft envelope, plus a little deterministic jitter. */
function resonanceShape(count: number, seed: number): number[] {
  return Array.from({ length: count }, (_, i) => {
    const x = i / Math.max(count - 1, 1)
    const beat = Math.abs(Math.sin(x * Math.PI * 5.2 + seed) * Math.cos(x * Math.PI * 1.3))
    const envelope = 0.55 + 0.45 * Math.sin(x * Math.PI)
    const jitter = ((Math.sin((i + 1) * 12.9898 * seed) * 43758.5453) % 1 + 1) % 1
    return Math.min(1, 0.18 + 0.82 * (0.7 * beat * envelope + 0.3 * jitter))
  })
}
