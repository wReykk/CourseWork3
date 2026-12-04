import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { PlaybackQueue } from '@renderer/playback/PlaybackQueue'
import { PlayerController } from '@renderer/playback/PlayerController'
import { FakeFacade, catalogItem } from '@renderer/playback/testing'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { PlayerBar } from './PlayerBar'

async function renderBar() {
  const facade = new FakeFacade()
  const player = new PlayerController({
    facade,
    queue: new PlaybackQueue(),
    recordListen: async () => {},
    notify: () => {}
  })
  await player.playList([catalogItem('a'), catalogItem('b')], 0)
  const services = {
    player,
    session: { freshAccessToken: async () => 't' },
    serverUrl: () => 'http://srv'
  } as unknown as Services
  const onToggleQueue = vi.fn()
  const onToggleEq = vi.fn()
  render(
    <ServicesContext.Provider value={services}>
      <PlayerBar onToggleQueue={onToggleQueue} onToggleEq={onToggleEq} />
    </ServicesContext.Provider>
  )
  return { facade, player, onToggleQueue, onToggleEq }
}

describe('PlayerBar', () => {
  it('buttons execute commands', async () => {
    const { player, facade } = await renderBar()
    const playPause = vi.spyOn(player, 'playPause')
    const next = vi.spyOn(player, 'next')
    const previous = vi.spyOn(player, 'previous')

    await userEvent.click(screen.getByRole('button', { name: uk.player.pause }))
    expect(playPause).toHaveBeenCalledTimes(1)
    expect(facade.playing).toBe(false)
    expect(screen.getByRole('button', { name: uk.player.play })).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: uk.commands.next }))
    await userEvent.click(screen.getByRole('button', { name: uk.commands.previous }))
    expect(next).toHaveBeenCalledTimes(1)
    expect(previous).toHaveBeenCalledTimes(1)
  })

  it('shows the current track', async () => {
    await renderBar()

    expect(screen.getByText('Трек a')).toBeInTheDocument()
    expect(screen.getByText('Виконавець')).toBeInTheDocument()
  })

  it('repeat icon cycles', async () => {
    await renderBar()

    await userEvent.click(screen.getByRole('button', { name: uk.player.repeat.OFF }))
    await userEvent.click(screen.getByRole('button', { name: uk.player.repeat.ALL }))
    expect(screen.getByRole('button', { name: uk.player.repeat.ONE })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: uk.player.repeat.ONE }))
    expect(screen.getByRole('button', { name: uk.player.repeat.OFF })).toHaveAttribute('aria-pressed', 'false')
  })

  it('shuffle toggles and drawers open', async () => {
    const { player, onToggleEq, onToggleQueue } = await renderBar()

    await userEvent.click(screen.getByRole('button', { name: uk.commands.toggleShuffle }))
    expect(player.state.shuffle).toBe(true)
    expect(screen.getByRole('button', { name: uk.commands.toggleShuffle })).toHaveAttribute('aria-pressed', 'true')

    await userEvent.click(screen.getByRole('button', { name: uk.player.queue }))
    await userEvent.click(screen.getByRole('button', { name: uk.player.equalizer }))
    expect(onToggleQueue).toHaveBeenCalled()
    expect(onToggleEq).toHaveBeenCalled()
  })

  it('volume slider sets the volume', async () => {
    const { player } = await renderBar()
    const slider = screen.getByRole('slider', { name: uk.player.volume })

    // jsdom does not move range inputs with the keyboard; the browser fires the same change event.
    fireEvent.change(slider, { target: { value: '0.4' } })

    expect(player.state.volume).toBe(0.4)
  })
})
