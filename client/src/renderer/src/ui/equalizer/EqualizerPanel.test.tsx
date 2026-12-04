import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '@renderer/api/errors'
import type { EqPresetDto } from '@renderer/api/types'
import { EqualizerModel } from '@renderer/equalizer/EqualizerModel'
import { ServicesContext, type Services } from '@renderer/store/services'
import { uk } from '../strings'
import { EqualizerPanel } from './EqualizerPanel'

const rock: EqPresetDto = { id: 'rock', name: 'Rock', preampDb: -2, bandGains: [5, 4, 3, 1, -1, -1, 1, 3, 4, 5], builtIn: true }
const mine: EqPresetDto = { id: 'm1', name: 'Мій', preampDb: 0, bandGains: Array(10).fill(1), builtIn: false }

async function renderPanel() {
  const eq = new EqualizerModel()
  const presets = {
    load: vi.fn(async () => [rock, mine]),
    saveAs: vi.fn(async (name: string) => {
      if (name === 'Мій') throw new ApiError(409, 'PRESET_NAME_TAKEN', 'Пресет з такою назвою вже існує')
      return { ...mine, id: 'm2', name }
    }),
    update: vi.fn(async () => mine),
    remove: vi.fn(async () => {})
  }
  const onClose = vi.fn()
  const services = { eq, presets, store: { getState: () => ({ notify: vi.fn() }) } } as unknown as Services
  render(
    <ServicesContext.Provider value={services}>
      <EqualizerPanel onClose={onClose} />
    </ServicesContext.Provider>
  )
  await screen.findByText('Rock')
  return { eq, presets, onClose }
}

describe('EqualizerPanel', () => {
  it('ten band sliders and a preamp', async () => {
    await renderPanel()

    expect(screen.getByRole('slider', { name: '31 Гц' })).toBeInTheDocument()
    expect(screen.getByRole('slider', { name: '16 кГц' })).toBeInTheDocument()
    expect(screen.getAllByRole('slider')).toHaveLength(11)
  })

  it('cancel restores sliders', async () => {
    const { eq, onClose } = await renderPanel()

    fireEvent.change(screen.getByRole('slider', { name: '1 кГц' }), { target: { value: '7.5' } })
    fireEvent.change(screen.getByRole('slider', { name: uk.equalizer.preamp }), { target: { value: '-4' } })
    expect(eq.settings.bandGains[5]).toBe(7.5)

    await userEvent.click(screen.getByRole('button', { name: uk.equalizer.cancel }))

    expect(eq.settings.bandGains[5]).toBe(0)
    expect(eq.settings.preampDb).toBe(0)
    expect(onClose).toHaveBeenCalled()
  })

  it('apply keeps the new values', async () => {
    const { eq, onClose } = await renderPanel()

    await userEvent.click(screen.getByRole('button', { name: 'Rock' }))
    await userEvent.click(screen.getByRole('button', { name: uk.equalizer.apply }))

    expect(eq.settings).toMatchObject({ presetId: 'rock', preampDb: -2 })
    expect(onClose).toHaveBeenCalled()
  })

  it('save as preset shows name-taken message', async () => {
    const { presets } = await renderPanel()

    await userEvent.click(screen.getByRole('button', { name: uk.equalizer.saveAs }))
    await userEvent.type(screen.getByRole('textbox', { name: uk.equalizer.presetName }), 'Мій{Enter}')

    expect(presets.saveAs).toHaveBeenCalled()
    expect(await screen.findByRole('alert')).toHaveTextContent('Пресет з такою назвою вже існує')
  })

  it('built-in preset has no delete button', async () => {
    await renderPanel()

    const builtIn = screen.getByRole('button', { name: 'Rock' }).closest('li') as HTMLElement
    const own = screen.getByRole('button', { name: 'Мій' }).closest('li') as HTMLElement

    expect(within(builtIn).queryByRole('button', { name: uk.equalizer.deletePreset })).toBeNull()
    expect(within(own).getByRole('button', { name: uk.equalizer.deletePreset })).toBeInTheDocument()
  })

  it('switching off keeps the values', async () => {
    const { eq } = await renderPanel()
    fireEvent.change(screen.getByRole('slider', { name: '62 Гц' }), { target: { value: '3' } })

    await userEvent.click(screen.getByRole('checkbox', { name: uk.equalizer.enabled }))

    expect(eq.settings).toMatchObject({ enabled: false })
    expect(eq.settings.bandGains[1]).toBe(3)
  })
})
