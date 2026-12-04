import type { PlayerCommandId } from '@shared/types'
import { uk } from '@renderer/ui/strings'
import type { PlayerController } from './PlayerController'

export type { PlayerCommandId }

/**
 * One player action as an object (Command pattern). The play button, the Space key and the keyboard's media
 * key all look up the same command and call `execute()`; none of them knows how the player works.
 */
export interface PlayerCommand {
  readonly id: PlayerCommandId
  readonly label: string
  execute(): void
}

const SEEK_STEP_SEC = 10
const VOLUME_STEP = 0.05

export function createPlayerCommands(c: PlayerController): Record<PlayerCommandId, PlayerCommand> {
  const make = (id: PlayerCommandId, run: () => unknown): PlayerCommand => ({
    id,
    label: uk.commands[id],
    execute: () => void run()
  })
  return {
    playPause: make('playPause', () => c.playPause()),
    stop: make('stop', () => c.stop()),
    next: make('next', () => c.next()),
    previous: make('previous', () => c.previous()),
    seekForward: make('seekForward', () => c.seek(c.state.positionSec + SEEK_STEP_SEC)),
    seekBackward: make('seekBackward', () => c.seek(c.state.positionSec - SEEK_STEP_SEC)),
    volumeUp: make('volumeUp', () => c.setVolume(c.state.volume + VOLUME_STEP)),
    volumeDown: make('volumeDown', () => c.setVolume(c.state.volume - VOLUME_STEP)),
    toggleShuffle: make('toggleShuffle', () => c.toggleShuffle()),
    cycleRepeat: make('cycleRepeat', () => c.cycleRepeat())
  }
}
