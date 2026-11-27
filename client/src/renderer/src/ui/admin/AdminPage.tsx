import { useState } from 'react'
import { uk } from '../strings'
import { CatalogEditor } from './CatalogEditor'
import { FormatStats } from './FormatStats'
import { UploadTracks } from './UploadTracks'
import { UsersTable } from './UsersTable'

type Tab = 'upload' | 'catalog' | 'users' | 'stats'
const TABS: Tab[] = ['upload', 'catalog', 'users', 'stats']

/** "Адміністрування": only in the sidebar of an ADMIN (the server checks the role on every call anyway). */
export function AdminPage() {
  const [tab, setTab] = useState<Tab>('upload')
  return (
    <section className="page">
      <header className="page__head">
        <h1>{uk.nav.admin}</h1>
        <div className="tabs" role="tablist">
          {TABS.map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className="tab" onClick={() => setTab(t)}>
              {uk.admin[t]}
            </button>
          ))}
        </div>
      </header>
      {tab === 'upload' && <UploadTracks />}
      {tab === 'catalog' && <CatalogEditor />}
      {tab === 'users' && <UsersTable />}
      {tab === 'stats' && <FormatStats />}
    </section>
  )
}
