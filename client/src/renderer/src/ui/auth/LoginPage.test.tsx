import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@renderer/api/errors'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { LoginPage } from './LoginPage'

const USER = { id: 'u1', username: 'Слухач', email: 'l@test.com', role: 'LISTENER' as const }

function renderLogin(login: () => Promise<void>) {
  const session = { login: vi.fn(login), user: USER, logout: async () => {} }
  const store = createAppStore({ session, player: { dropCatalogItems: () => {} }, saveTheme: async () => {} })
  store.setState({ mode: 'auth' })
  const services = {
    session,
    store,
    serverUrl: () => 'http://localhost:8080',
    setServerUrl: vi.fn(async () => {}),
    afterSignIn: vi.fn(async () => {})
  } as unknown as Services
  render(
    <ServicesContext.Provider value={services}>
      <LoginPage />
    </ServicesContext.Provider>
  )
  return { store, session, services }
}

async function submit(email = 'l@test.com', password = 'correct-horse-battery') {
  const user = userEvent.setup()
  await user.type(screen.getByLabelText(uk.auth.email), email)
  await user.type(screen.getByLabelText(uk.auth.password), password)
  await user.click(screen.getByRole('button', { name: uk.auth.login }))
  return user
}

describe('LoginPage', () => {
  it('signs in', async () => {
    const { store, session, services } = renderLogin(async () => {})

    await submit()

    expect(session.login).toHaveBeenCalledWith('l@test.com', 'correct-horse-battery')
    expect(store.getState()).toMatchObject({ mode: 'online', user: USER })
    expect(services.afterSignIn).toHaveBeenCalled()
  })

  it('wrong password message', async () => {
    renderLogin(async () => {
      throw new ApiError(401, 'INVALID_CREDENTIALS', 'Невірний email або пароль')
    })

    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(uk.auth.invalidCredentials)
  })

  it('blocked message', async () => {
    renderLogin(async () => {
      throw new ApiError(403, 'ACCOUNT_BLOCKED', 'Обліковий запис заблоковано адміністратором')
    })

    await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent('Обліковий запис заблоковано адміністратором')
  })

  it('server down offers offline', async () => {
    const { store } = renderLogin(async () => {
      throw ApiError.network()
    })

    const user = await submit()

    expect(await screen.findByRole('alert')).toHaveTextContent(uk.serverUnavailable)
    await user.click(screen.getByRole('button', { name: uk.auth.workOffline }))
    expect(store.getState().mode).toBe('offline')
  })

  it('server address can be changed', async () => {
    const { services } = renderLogin(async () => {})
    const user = userEvent.setup()
    const field = screen.getByLabelText(uk.auth.serverUrl)

    await user.clear(field)
    await user.type(field, 'http://192.168.0.10:8080')
    await submit()

    expect(services.setServerUrl).toHaveBeenCalledWith('http://192.168.0.10:8080')
  })
})
