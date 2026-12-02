import type { AudioFormat } from '@renderer/api/types'
import { useServices } from '@renderer/store/services'
import { formatBytes } from '../common/format'
import { useLoad } from '../common/hooks'
import { uk } from '../strings'

const ORDER: AudioFormat[] = ['MP3', 'FLAC', 'WAV', 'OGG', 'OPUS', 'AAC']

/** How the catalog's files split by format (the server collects it with the Visitor pattern). */
export function FormatStats() {
  const { api } = useServices()
  const stats = useLoad(() => api.admin.formatStats(), [])
  if (stats.loading) return <p className="hint">{uk.loading}</p>
  if (!stats.data) return null
  const s = stats.data
  const total = s.losslessCount + s.lossyCount
  return (
    <div className="stats">
      <table className="table">
        <thead>
          <tr>
            <th>{uk.admin.format}</th>
            <th className="num">{uk.admin.count}</th>
            <th className="num">{uk.admin.volume}</th>
          </tr>
        </thead>
        <tbody>
          {ORDER.map((f) => (
            <tr key={f}>
              <td>{f}</td>
              <td className="num">{s.byFormat[f]?.count ?? 0}</td>
              <td className="num">{formatBytes(s.byFormat[f]?.totalBytes ?? 0)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="split" aria-hidden={total === 0}>
        <div className="split__bar">
          <span className="split__lossless" style={{ flexGrow: s.losslessCount }} />
          <span className="split__lossy" style={{ flexGrow: s.lossyCount }} />
        </div>
        <p>
          <span className="dot dot--lossless" /> {uk.admin.lossless}: {s.losslessCount}
        </p>
        <p>
          <span className="dot dot--lossy" /> {uk.admin.lossy}: {s.lossyCount}
        </p>
      </div>
    </div>
  )
}
