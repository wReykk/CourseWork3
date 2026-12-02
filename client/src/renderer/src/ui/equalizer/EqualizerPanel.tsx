import { useEffect, useState, type FormEvent } from 'react'
import { ApiError } from '@renderer/api/errors'
import type { EqPresetDto } from '@renderer/api/types'
import { EQ_FREQUENCIES, EQ_MAX_DB, EQ_MIN_DB } from '@renderer/audio/types'
import { useServices } from '@renderer/store/services'
import { useModel } from '../common/hooks'
import { uk } from '../strings'

export function frequencyLabel(hz: number): string {
  return hz >= 1000 ? `${hz / 1000} кГц` : `${hz} Гц`
}

/**
 * The equalizer drawer (табл. 1.8): ten band sliders and a preamp that change the sound at once, on/off,
 * presets. Opening it takes a snapshot (Memento); "Скасувати" returns to it, "Застосувати" keeps the changes.
 */
export function EqualizerPanel({ onClose }: { onClose(): void }) {
  const { eq, presets, store } = useServices()
  const settings = useModel(
    (cb) => eq.onChange(cb),
    () => eq.settings
  )
  const [snapshot] = useState(() => eq.createMemento())
  const [list, setList] = useState<EqPresetDto[]>([])
  const [naming, setNaming] = useState<{ mode: 'new' } | { mode: 'rename'; preset: EqPresetDto } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    presets
      .load()
      .then((loaded) => alive && setList(loaded))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)))
    return () => {
      alive = false
    }
  }, [presets])

  function cancel() {
    eq.restore(snapshot)
    onClose()
  }

  async function savePreset(name: string) {
    setError(null)
    try {
      if (naming?.mode === 'rename') {
        const updated = await presets.update(naming.preset.id, name, {
          enabled: true,
          preampDb: naming.preset.preampDb,
          bandGains: naming.preset.bandGains
        })
        setList((l) => l.map((p) => (p.id === updated.id ? updated : p)))
      } else {
        const created = await presets.saveAs(name, settings)
        setList((l) => [...l, created])
        eq.applyPreset(created)
        store.getState().notify(uk.equalizer.saved(created.name))
      }
      setNaming(null)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e))
    }
  }

  async function removePreset(preset: EqPresetDto) {
    try {
      await presets.remove(preset.id)
      setList((l) => l.filter((p) => p.id !== preset.id))
    } catch (e) {
      setError(e instanceof ApiError ? e.message : String(e))
    }
  }

  return (
    <aside className="drawer eq" aria-label={uk.equalizer.title} onKeyDown={(e) => e.key === 'Escape' && cancel()}>
      <header className="drawer__head">
        <h2>{uk.equalizer.title}</h2>
        <label className="switch">
          <input type="checkbox" checked={settings.enabled} onChange={(e) => eq.setEnabled(e.target.checked)} />
          <span>{uk.equalizer.enabled}</span>
        </label>
      </header>

      <div className={settings.enabled ? 'eq__bands' : 'eq__bands eq__bands--off'}>
        <Band
          label={uk.equalizer.preamp}
          short="Pre"
          value={settings.preampDb}
          onChange={(v) => eq.setPreamp(v)}
        />
        <span className="eq__divider" aria-hidden="true" />
        {EQ_FREQUENCIES.map((hz, i) => (
          <Band
            key={hz}
            label={frequencyLabel(hz)}
            short={hz >= 1000 ? `${hz / 1000}k` : String(hz)}
            value={settings.bandGains[i] ?? 0}
            onChange={(v) => eq.setBand(i, v)}
          />
        ))}
      </div>

      <section className="eq__presets">
        <h3>{uk.equalizer.presets}</h3>
        <ul className="preset-list">
          {list.map((p) => (
            <li key={p.id} className={settings.presetId === p.id ? 'preset preset--active' : 'preset'}>
              <button className="preset__name" onClick={() => eq.applyPreset(p)}>
                {p.name}
              </button>
              {p.builtIn ? (
                <span className="hint">{uk.equalizer.builtIn}</span>
              ) : (
                <span className="preset__actions">
                  <button
                    className="icon-button"
                    aria-label={uk.equalizer.renamePreset}
                    title={uk.equalizer.renamePreset}
                    onClick={() => setNaming({ mode: 'rename', preset: p })}
                  >
                    ✎
                  </button>
                  <button
                    className="icon-button"
                    aria-label={uk.equalizer.deletePreset}
                    title={uk.equalizer.deletePreset}
                    onClick={() => void removePreset(p)}
                  >
                    ×
                  </button>
                </span>
              )}
            </li>
          ))}
        </ul>
        {naming ? (
          <PresetNameForm
            initial={naming.mode === 'rename' ? naming.preset.name : ''}
            onSave={(name) => void savePreset(name)}
            onCancel={() => setNaming(null)}
          />
        ) : (
          <button className="button button--quiet" onClick={() => setNaming({ mode: 'new' })}>
            {uk.equalizer.saveAs}
          </button>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
      </section>

      <footer className="drawer__foot">
        <button className="button" onClick={cancel}>
          {uk.equalizer.cancel}
        </button>
        <button className="button button--primary" onClick={onClose}>
          {uk.equalizer.apply}
        </button>
      </footer>
    </aside>
  )
}

function Band({
  label,
  short,
  value,
  onChange
}: {
  label: string
  short: string
  value: number
  onChange(v: number): void
}) {
  return (
    <label className="band">
      <span className="band__value">{value > 0 ? `+${value}` : value}</span>
      <input
        className="band__slider"
        type="range"
        min={EQ_MIN_DB}
        max={EQ_MAX_DB}
        step={0.5}
        aria-label={label}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      <span className="band__label">{short}</span>
    </label>
  )
}

function PresetNameForm({ initial, onSave, onCancel }: { initial: string; onSave(name: string): void; onCancel(): void }) {
  const [name, setName] = useState(initial)
  function submit(e: FormEvent) {
    e.preventDefault()
    if (name.trim()) onSave(name.trim())
  }
  return (
    <form className="preset-form" onSubmit={submit}>
      <input
        className="input"
        autoFocus
        maxLength={50}
        aria-label={uk.equalizer.presetName}
        placeholder={uk.equalizer.presetName}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      />
      <button className="button button--primary" type="submit">
        {uk.equalizer.save}
      </button>
    </form>
  )
}
