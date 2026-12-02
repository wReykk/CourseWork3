import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { createAppStore } from '@renderer/store/appStore'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { Shell } from './Shell'

function renderShell() {
  const store = createAppStore({
    session: { logout: async () => {} },
    player: { dropCatalogItems: () => {} },
    saveTheme: async () => {}
  })
  store.setState({ mode: 'online', user: { id: 'u', username: 'U', email: 'u@t', role: 'LISTENER' } })
  const pages = { home: () => <p>home page</p>, search: () => <p>search page</p> }
  render(
    <ServicesContext.Provider value={{ store } as unknown as Services}>
      <Shell pages={pages} />
    </ServicesContext.Provider>
  )
  return { store }
}

describe('Shell history buttons', () => {
  it('← and → are disabled until there is somewhere to go', () => {
    renderShell()

    expect(screen.getByRole('button', { name: uk.nav.back })).toBeDisabled()
    expect(screen.getByRole('button', { name: uk.nav.forward })).toBeDisabled()
  })

  it('← returns to the previous page and → goes there again', async () => {
    const { store } = renderShell()
    await userEvent.click(screen.getByRole('button', { name: uk.nav.search }))
    expect(screen.getByText('search page')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: uk.nav.back }))
    expect(screen.getByText('home page')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: uk.nav.forward }))
    expect(store.getState().route).toEqual({ name: 'search' })
  })

  it('Alt+← / Alt+→ and the mouse side buttons move through the history', () => {
    const { store } = renderShell()
    store.getState().navigate({ name: 'search' })

    fireEvent.keyDown(window, { code: 'ArrowLeft', key: 'ArrowLeft', altKey: true })
    expect(store.getState().route).toEqual({ name: 'home' })
    fireEvent.keyDown(window, { code: 'ArrowRight', key: 'ArrowRight', altKey: true })
    expect(store.getState().route).toEqual({ name: 'search' })

    fireEvent.mouseUp(window, { button: 3 })
    expect(store.getState().route).toEqual({ name: 'home' })
    fireEvent.mouseUp(window, { button: 4 })
    expect(store.getState().route).toEqual({ name: 'search' })
  })
})
