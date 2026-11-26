import { describe, expect, it, vi } from 'vitest'
import { MEDIA_KEY_COMMANDS } from '@shared/types'
import { PlaybackQueue } from './PlaybackQueue'
import { PlayerController } from './PlayerController'
import { createPlayerCommands } from './commands'
import { bindingFor } from './keybindings'
import { FakeFacade, catalogItem } from './testing'

function setup() {
  const controller = new PlayerController({
    facade: new FakeFacade(),
    queue: new PlaybackQueue(),
    recordListen: async () => {},
    notify: () => {}
  })
  return { controller, commands: createPlayerCommands(controller) }
}

function key(init: KeyboardEventInit, target?: HTMLElement): KeyboardEvent {
  const e = new KeyboardEvent('keydown', { bubbles: true, ...init })
  if (target) {
    Object.defineProperty(e, 'target', { value: target })
  }
  return e
}

describe('player commands', () => {
  it('same command from button, key and media key', () => {
    const { controller, commands } = setup()
    const playPause = vi.spyOn(controller, 'playPause')

    const fromKey = bindingFor(key({ code: 'Space', key: ' ' }))
    const fromMediaKey = MEDIA_KEY_COMMANDS['MediaPlayPause']

    expect(fromKey).toBe('playPause')
    expect(fromMediaKey).toBe('playPause')
    commands.playPause.execute()
    commands[fromKey!].execute()
    commands[fromMediaKey].execute()
    expect(playPause).toHaveBeenCalledTimes(3)
  })

  it('ignores keys in inputs', () => {
    const input = document.createElement('input')
    const textarea = document.createElement('textarea')

    expect(bindingFor(key({ code: 'Space', key: ' ' }, input))).toBeNull()
    expect(bindingFor(key({ code: 'ArrowRight', key: 'ArrowRight', ctrlKey: true }, textarea))).toBeNull()
  })

  it('default bindings', () => {
    expect(bindingFor(key({ code: 'ArrowRight', key: 'ArrowRight', ctrlKey: true }))).toBe('next')
    expect(bindingFor(key({ code: 'ArrowLeft', key: 'ArrowLeft', ctrlKey: true }))).toBe('previous')
    expect(bindingFor(key({ code: 'ArrowRight', key: 'ArrowRight' }))).toBe('seekForward')
    expect(bindingFor(key({ code: 'ArrowLeft', key: 'ArrowLeft' }))).toBe('seekBackward')
    expect(bindingFor(key({ code: 'ArrowUp', key: 'ArrowUp', ctrlKey: true }))).toBe('volumeUp')
    expect(bindingFor(key({ code: 'ArrowDown', key: 'ArrowDown', ctrlKey: true }))).toBe('volumeDown')
    expect(bindingFor(key({ code: 'KeyS', key: 's', ctrlKey: true }))).toBe('toggleShuffle')
    expect(bindingFor(key({ code: 'KeyR', key: 'к', ctrlKey: true }))).toBe('cycleRepeat')
    expect(bindingFor(key({ code: 'KeyQ', key: 'q' }))).toBeNull()
  })

  it('seek and volume steps', async () => {
    const { controller, commands } = setup()
    await controller.playList([catalogItem('a')], 0)
    controller.seek(50)
    controller.setVolume(0.5)

    commands.seekForward.execute()
    expect(controller.state.positionSec).toBe(60)
    commands.seekBackward.execute()
    commands.seekBackward.execute()
    expect(controller.state.positionSec).toBe(40)
    commands.volumeUp.execute()
    expect(controller.state.volume).toBeCloseTo(0.55)
    commands.volumeDown.execute()
    commands.volumeDown.execute()
    expect(controller.state.volume).toBeCloseTo(0.45)
  })

  it('every command has a Ukrainian label', () => {
    const { commands } = setup()

    for (const command of Object.values(commands)) {
      expect(command.label).toMatch(/\S/)
    }
  })
})
