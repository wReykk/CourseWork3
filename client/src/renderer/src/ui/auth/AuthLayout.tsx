import type { ReactNode } from 'react'
import { Waveform } from '../common/Waveform'
import { uk } from '../strings'

/** Login and registration share one screen: the wordmark on the left, the form on the right. */
export function AuthLayout({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="auth">
      <section className="auth__brand" aria-hidden="true">
        <Waveform bars={48} progress={0.62} />
        <p className="auth__wordmark">{uk.appName}</p>
        <p className="auth__tagline">{uk.tagline}</p>
      </section>
      <section className="auth__panel">
        <h1 className="auth__title">{title}</h1>
        {children}
      </section>
    </div>
  )
}
