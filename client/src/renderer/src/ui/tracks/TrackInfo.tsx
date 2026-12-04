import type { PlayableItem } from '@renderer/audio/types'
import { itemArtist } from '@renderer/audio/types'
import { formatBytes, formatDuration } from '../common/format'
import { uk } from '../strings'

/** "Відомості про файл": format details of a track (ФВ-11). */
export function TrackInfo({ item, onClose }: { item: PlayableItem; onClose(): void }) {
  const t = uk.tracks
  const rows: [string, string][] = []
  if (item.kind === 'CATALOG') {
    const file = item.track.files[0]
    rows.push([t.format, file?.format ?? t.unknown])
    rows.push([t.codec, file?.codec ?? t.unknown])
    rows.push([t.bitrate, file?.bitrateKbps ? `${file.bitrateKbps} кбіт/с` : t.unknown])
    rows.push([t.sampleRate, file?.sampleRateHz ? `${file.sampleRateHz} Гц` : t.unknown])
    rows.push([t.size, file ? formatBytes(file.sizeBytes) : t.unknown])
  } else {
    const track = item.track
    rows.push([t.format, track.format])
    rows.push([t.codec, track.codec ?? t.unknown])
    rows.push([t.bitrate, track.bitrateKbps ? `${track.bitrateKbps} кбіт/с` : t.unknown])
    rows.push([t.sampleRate, track.sampleRateHz ? `${track.sampleRateHz} Гц` : t.unknown])
    rows.push([t.path, track.path])
  }
  rows.push([t.duration, formatDuration(item.track.durationSec)])

  return (
    <div className="dialog-backdrop" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label={t.fileInfo}
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => e.key === 'Escape' && onClose()}
      >
        <h2 className="dialog__title">{item.track.title}</h2>
        <p className="hint">{itemArtist(item)}</p>
        <dl className="details">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <button className="button" autoFocus onClick={onClose}>
          {uk.close}
        </button>
      </div>
    </div>
  )
}
