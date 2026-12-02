import { useState, type FormEvent } from 'react'
import { ApiError } from '@renderer/api/errors'
import { useServices } from '@renderer/store/services'
import { uk } from '../strings'
import { AuthLayout } from './AuthLayout'
import { authErrorText } from './LoginPage'

export function RegisterPage({ onLogin }: { onLogin: () => void }) {
  const services = useServices()
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: FormEvent) {
    e.preventDefault()
    if (password.length < 8) {
      setError(uk.auth.passwordTooShort)
      return
    }
    setBusy(true)
    setError(null)
    try {
      await services.session.register(username.trim(), email.trim(), password)
      const user = services.session.user
      if (user) {
        services.store.getState().signedIn(user)
        await services.afterSignIn()
      }
    } catch (err) {
      setError(err instanceof ApiError && err.code === 'EMAIL_TAKEN' ? uk.auth.emailTaken : authErrorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout title={uk.auth.registerTitle}>
      <form className="auth-form" onSubmit={(e) => void submit(e)}>
        <label className="field">
          <span>{uk.auth.username}</span>
          <input required maxLength={50} value={username} onChange={(e) => setUsername(e.target.value)} />
        </label>
        <label className="field">
          <span>{uk.auth.email}</span>
          <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span>{uk.auth.password}</span>
          <input
            type="password"
            autoComplete="new-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button button--primary" type="submit" disabled={busy}>
          {uk.auth.register}
        </button>
        <button className="link-button" type="button" onClick={onLogin}>
          {uk.auth.toLogin}
        </button>
      </form>
    </AuthLayout>
  )
}
