import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { localItem } from '@renderer/playback/testing'
import { TrackContextMenu } from './TrackContextMenu'

const actions = { play: vi.fn(), playNext: vi.fn(), addToQueue: vi.fn(), showInfo: vi.fn() }

afterEach(() => vi.restoreAllMocks())

describe('TrackContextMenu', () => {
  it('opened near the bottom-right corner, it moves up and left to stay inside the window', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 220, height: 300 } as DOMRect)
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(700)

    render(<TrackContextMenu item={localItem('a')} x={950} y={600} actions={actions} onClose={vi.fn()} />)

    const menu = screen.getByRole('menu')
    expect(menu.style.left).toBe(`${1000 - 220 - 8}px`)
    expect(menu.style.top).toBe(`${700 - 300 - 8}px`)
  })

  it('opened with room around, it stays at the pointer', () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ width: 220, height: 300 } as DOMRect)
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1000)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(700)

    render(<TrackContextMenu item={localItem('a')} x={100} y={50} actions={actions} onClose={vi.fn()} />)

    expect(screen.getByRole('menu').style.left).toBe('100px')
    expect(screen.getByRole('menu').style.top).toBe('50px')
  })
})
