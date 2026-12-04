import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { createAppStore } from '@renderer/store/appStore'
import type { Services } from '@renderer/store/services'
import { App } from './App'
import { uk } from './strings'

function services(mode: 'loading' | 'auth'): Services {
  const store = createAppStore({
    session: { logout: async () => {} },
    player: { dropCatalogItems: () => {} },
    saveTheme: async () => {}
  })
  store.setState({ mode })
  return {
    store,
    start: async () => {},
    serverUrl: () => 'http://localhost:8080'
  } as unknown as Services
}

describe('App', () => {
  it('renders Ukrainian shell', () => {
    const { container } = render(<App services={services('loading')} />)

    expect(screen.getByText(uk.appName)).toBeInTheDocument()
    expect(container.querySelector('[data-theme="light"]')).not.toBeNull()
  })

  it('shows the login page when nobody is signed in', () => {
    render(<App services={services('auth')} />)

    expect(screen.getByRole('button', { name: uk.auth.login })).toBeInTheDocument()
  })
})
