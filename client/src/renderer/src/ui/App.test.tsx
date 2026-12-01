import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { App } from './App'
import { uk } from './strings'

describe('App', () => {
  it('renders Ukrainian shell', () => {
    const { container } = render(<App />)

    expect(screen.getByText(uk.appName)).toBeInTheDocument()
    expect(container.querySelector('[data-theme="light"]')).not.toBeNull()
  })
})
