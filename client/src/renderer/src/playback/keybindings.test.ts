import { describe, expect, it } from 'vitest'
import { bindingFor } from './keybindings'

describe('bindingFor', () => {
  it('a bare arrow seeks', () => {
    expect(bindingFor(new KeyboardEvent('keydown', { code: 'ArrowLeft' }))).toBe('seekBackward')
  })

  it('Alt+arrow is left to page history, not taken for a seek', () => {
    expect(bindingFor(new KeyboardEvent('keydown', { code: 'ArrowLeft', altKey: true }))).toBeNull()
    expect(bindingFor(new KeyboardEvent('keydown', { code: 'ArrowRight', altKey: true }))).toBeNull()
  })
})
