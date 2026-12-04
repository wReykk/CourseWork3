import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { PlayerCommand, PlayerCommandId } from '@renderer/playback/commands'
import { useHotkeys } from './useHotkeys'

function commands() {
  const all = {} as Record<PlayerCommandId, PlayerCommand>
  for (const id of ['playPause', 'stop', 'next', 'previous', 'seekForward', 'seekBackward', 'volumeUp', 'volumeDown', 'toggleShuffle', 'cycleRepeat'] as const) {
    all[id] = { id, label: id, execute: vi.fn() }
  }
  return all
}

function Harness({ cmds, onMediaKey }: { cmds: Record<PlayerCommandId, PlayerCommand>; onMediaKey: (cb: (id: PlayerCommandId) => void) => () => void }) {
  useHotkeys(cmds, onMediaKey)
  return <button>кнопка</button>
}

describe('useHotkeys', () => {
  it('runs the bound command and the media key command', () => {
    const cmds = commands()
    let media: ((id: PlayerCommandId) => void) | null = null
    render(<Harness cmds={cmds} onMediaKey={(cb) => ((media = cb), () => {})} />)

    fireEvent.keyDown(document.body, { code: 'Space', key: ' ' })
    fireEvent.keyDown(document.body, { code: 'ArrowRight', key: 'ArrowRight', ctrlKey: true })
    media!('previous')

    expect(cmds.playPause.execute).toHaveBeenCalledTimes(1)
    expect(cmds.next.execute).toHaveBeenCalledTimes(1)
    expect(cmds.previous.execute).toHaveBeenCalledTimes(1)
  })

  it('Space on a focused button only clicks the button', () => {
    const cmds = commands()
    const { getByRole } = render(<Harness cmds={cmds} onMediaKey={() => () => {}} />)

    fireEvent.keyDown(getByRole('button'), { code: 'Space', key: ' ' })

    expect(cmds.playPause.execute).not.toHaveBeenCalled()
  })
})
