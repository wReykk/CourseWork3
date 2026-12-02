import { describe, expect, it, vi } from 'vitest'
import { CommandHistory } from './CommandHistory'

describe('CommandHistory', () => {
  it('undo/redo order', () => {
    const h = new CommandHistory<string>()
    h.push('a')
    h.push('b')

    expect(h.popUndo()).toBe('b')
    expect(h.popUndo()).toBe('a')
    expect(h.popUndo()).toBeNull()
    expect(h.popRedo()).toBe('a')
    expect(h.popRedo()).toBe('b')
    expect(h.popRedo()).toBeNull()
    expect(h.canUndo).toBe(true)
    expect(h.canRedo).toBe(false)
  })

  it('new command clears redo', () => {
    const h = new CommandHistory<string>()
    h.push('a')
    h.popUndo()
    expect(h.canRedo).toBe(true)

    h.push('b')

    expect(h.canRedo).toBe(false)
    expect(h.popUndo()).toBe('b')
  })

  it('a failed undo or redo can be put back', () => {
    const h = new CommandHistory<string>()
    h.push('a')

    h.popUndo()
    h.cancelUndo()
    expect(h.canUndo).toBe(true)
    expect(h.canRedo).toBe(false)

    h.popUndo()
    h.popRedo()
    h.cancelRedo()
    expect(h.canRedo).toBe(true)
    expect(h.canUndo).toBe(false)
  })

  it('clear and onChange', () => {
    const h = new CommandHistory<string>()
    const cb = vi.fn()
    h.onChange(cb)
    h.push('a')

    h.clear()

    expect(h.canUndo).toBe(false)
    expect(cb).toHaveBeenCalledTimes(2)
  })
})
