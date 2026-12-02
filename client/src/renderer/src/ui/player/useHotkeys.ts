import { useEffect } from 'react'
import type { PlayerCommand, PlayerCommandId } from '@renderer/playback/commands'
import { bindingFor } from '@renderer/playback/keybindings'

/**
 * Hotkeys on the window and the keyboard's media keys run the same PlayerCommand objects as the buttons
 * (ФВ-16). Space on a focused button is left to the button (otherwise it would toggle twice).
 */
export function useHotkeys(
  commands: Record<PlayerCommandId, PlayerCommand>,
  onMediaKey: (cb: (id: PlayerCommandId) => void) => () => void
): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Space' && e.target instanceof HTMLElement && e.target.closest('button, [role="slider"]')) {
        return
      }
      const id = bindingFor(e)
      if (id) {
        e.preventDefault()
        commands[id].execute()
      }
    }
    window.addEventListener('keydown', onKey)
    const unsubscribe = onMediaKey((id) => commands[id]?.execute())
    return () => {
      window.removeEventListener('keydown', onKey)
      unsubscribe()
    }
  }, [commands, onMediaKey])
}
