import { useEffect, useRef, useState } from 'react'
import { useAppState, useServices } from '@renderer/store/services'
import { useModel } from '../common/hooks'
import { uk } from '../strings'
import { NewPlaylistDialog } from './NewPlaylistDialog'

/** The playlists block of the sidebar: the user's playlists, "Новий плейлист", "Імпорт M3U". */
export function PlaylistSidebarList() {
  const { playlists } = useServices()
  const route = useAppState((s) => s.route)
  const navigate = useAppState((s) => s.navigate)
  const list = useModel(
    (cb) => playlists.onChange(cb),
    () => playlists.summaries
  )
  const [creating, setCreating] = useState(false)
  const fileInput = useRef<HTMLInputElement>(null)

  useEffect(() => {
    void playlists.refresh()
  }, [playlists])

  async function onImport(file: File | undefined) {
    if (!file) return
    const created = await playlists.importM3u(file)
    if (created) navigate({ name: 'playlist', id: created.id })
  }

  return (
    <section className="sidebar__playlists" aria-label={uk.nav.playlists}>
      <p className="sidebar__heading">{uk.nav.playlists}</p>
      <ul className="sidebar__nav">
        {list.map((p) => {
          const active = route.name === 'playlist' && route.id === p.id
          return (
            <li key={p.id}>
              <button
                className={active ? 'nav-item nav-item--active' : 'nav-item'}
                aria-current={active ? 'page' : undefined}
                onClick={() => navigate({ name: 'playlist', id: p.id })}
              >
                {p.title}
              </button>
            </li>
          )
        })}
      </ul>
      <div className="sidebar__actions">
        <button className="button button--quiet" onClick={() => setCreating(true)}>
          + {uk.playlists.newPlaylist}
        </button>
        <button className="button button--quiet" onClick={() => fileInput.current?.click()}>
          {uk.playlists.importM3u}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept=".m3u,.m3u8,audio/x-mpegurl"
          hidden
          onChange={(e) => {
            void onImport(e.target.files?.[0])
            e.target.value = ''
          }}
        />
      </div>
      {creating && <NewPlaylistDialog onClose={() => setCreating(false)} />}
    </section>
  )
}
