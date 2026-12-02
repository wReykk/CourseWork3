import { useState, type FormEvent } from 'react'
import { ApiError } from '@renderer/api/errors'
import { useAppState, useServices } from '@renderer/store/services'
import { uk } from '../strings'
import { AuthLayout } from './AuthLayout'

/** Turns a failed sign-in into the text the user sees; the server's own message where it is already clear. */
export function authErrorText(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'INVALID_CREDENTIALS') return uk.auth.invalidCredentials
    if (e.code === 'NETWORK') return uk.serverUnavailable
    return e.message
  }
  return e instanceof Error ? e.message : String(e)
}

export function LoginPage({ onRegister }: { onRegister?: () => void }) {
  const services = useServices()
  const serverDown = useAppState((s) => s.serverDown)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [server, setServer] = useState(services.serverUrl())
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      if (server.trim() !== services.serverUrl()) {
        await services.setServerUrl(server)
      }
      await services.session.login(email.trim(), password)
      const user = services.session.user
      if (user) {
        services.store.getState().signedIn(user)
        await services.afterSignIn()
      }
    } catch (err) {
      services.store.getState().setServerDown(err instanceof ApiError && err.code === 'NETWORK')
      setError(authErrorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={uk.auth.loginTitle}>
      <form className="auth-form" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>{uk.auth.email}</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>{uk.auth.password}</span>
          <input
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="field field--quiet">
          <span>{uk.auth.serverUrl}</span>
          <input type="url" required value={server} onChange={(e) => setServer(e.target.value)} />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button button--primary" type="submit" disabled={busy}>
          {uk.auth.login}
        </button>
        {serverDown && (
          <div className="offline-offer">
            <button
              className="button"
              type="button"
              onClick={() => services.store.getState().goOffline()}
            >
              {uk.auth.workOffline}
            </button>
            <p className="hint">{uk.auth.offlineHint}</p>
          </div>
        )}
        {onRegister && (
          <button className="link-button" type="button" onClick={onRegister}>
            {uk.auth.toRegister}
          </button>
        )}
      </form>
    </AuthLayout>
  )
}
