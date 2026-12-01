import type { PlayerCommandId } from '@shared/types'

/**
 * Hotkeys by physical key (`KeyboardEvent.code`), so Ctrl+S works the same with the Ukrainian layout
 * (where that key types «і»).
 */
export const DEFAULT_BINDINGS: Readonly<Record<string, PlayerCommandId>> = {
  Space: 'playPause',
  'Ctrl+ArrowRight': 'next',
  'Ctrl+ArrowLeft': 'previous',
  ArrowRight: 'seekForward',
  ArrowLeft: 'seekBackward',
  'Ctrl+ArrowUp': 'volumeUp',
  'Ctrl+ArrowDown': 'volumeDown',
  'Ctrl+S': 'toggleShuffle',
  'Ctrl+R': 'cycleRepeat'
}

/** The command for a key press, or null — always null while the user types in a field or holds Alt. */
export function bindingFor(e: KeyboardEvent, bindings = DEFAULT_BINDINGS): PlayerCommandId | null {
  // Alt+← / Alt+→ belong to page history (the header arrows), not to the player.
  if (isTyping(e.target) || e.altKey) {
    return null
  }
  const key = e.code.startsWith('Key') ? e.code.slice(3) : e.code
  const combo = (e.ctrlKey || e.metaKey ? 'Ctrl+' : '') + key
  return bindings[combo] ?? null
}

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false
  }
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    target instanceof HTMLSelectElement ||
    target.isContentEditable
  )
}
