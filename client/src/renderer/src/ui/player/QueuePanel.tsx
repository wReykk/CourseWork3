import { itemArtist } from '@renderer/audio/types'
import type { QueueEntry } from '@renderer/playback/PlaybackQueue'
import { useServices } from '@renderer/store/services'
import { useModel } from '../common/hooks'
import { uk } from '../strings'

/** "Черга": what plays now, what was queued by hand, and what follows from the list. */
export function QueuePanel({ onClose }: { onClose(): void }) {
  const { player } = useServices()
  const state = useModel(
    (cb) => player.onChange(cb),
    () => player.state
  )
  const queue = player.queue
  const index = state.current ? queue.list.indexOf(state.current) : -1
  const fromList = state.shuffle ? [] : queue.list.slice(index + 1)

  return (
    <aside className="drawer" aria-label={uk.player.queue}>
      <header className="drawer__head">
        <h2>{uk.player.queue}</h2>
        <button className="icon-button" aria-label={uk.close} onClick={onClose}>
          ×
        </button>
      </header>
      <Section title={uk.player.nowPlaying} entries={state.current ? [state.current] : []} />
      <Section title={uk.player.upNext} entries={[...queue.upNext]} />
      {!state.shuffle && <Section title={uk.player.fromList} entries={fromList} />}
    </aside>
  )
}

function Section({ title, entries }: { title: string; entries: QueueEntry[] }) {
  return (
    <section className="queue-section">
      <h3>{title}</h3>
      {entries.length === 0 ? (
        <p className="hint">{uk.player.queueEmpty}</p>
      ) : (
        <ol className="queue-list">
          {entries.map((e) => (
            <li key={e.key}>
              <span className="queue-list__title">{e.item.track.title}</span>
              <span className="hint">{itemArtist(e.item)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}
