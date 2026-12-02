import { useMemo } from 'react'
import { itemArtist } from '@renderer/audio/types'
import { createPlayerCommands } from '@renderer/playback/commands'
import { useServices } from '@renderer/store/services'
import { Cover } from '../common/Cover'
import { formatDuration } from '../common/format'
import { useModel } from '../common/hooks'
import { Waveform } from '../common/Waveform'
import { uk } from '../strings'

/**
 * The bottom bar: what plays, the controls, the waveform seek bar, volume, queue and equalizer toggles.
 * Every control runs a PlayerCommand — the same objects the hotkeys and media keys use.
 */
export function PlayerBar({ onToggleQueue, onToggleEq }: { onToggleQueue(): void; onToggleEq(): void }) {
  const { player } = useServices()
  const state = useModel(
    (cb) => player.onChange(cb),
    () => player.state
  )
  const commands = useMemo(() => createPlayerCommands(player), [player])
  const item = state.current?.item ?? null
  const progress = state.durationSec > 0 ? state.positionSec / state.durationSec : 0

  return (
    <div className="player">
      <div className="player__track">
        {item ? (
          <>
            <Cover
              url={item.kind === 'CATALOG' ? item.track.album?.coverUrl : null}
              title={item.track.title}
              size={52}
            />
            <div className="player__text">
              <span className="player__title">{item.track.title}</span>
              <span className="player__artist">{itemArtist(item)}</span>
            </div>
          </>
        ) : (
          <span className="hint">{uk.player.nothingPlaying}</span>
        )}
      </div>

      <div className="player__center">
        <div className="player__controls">
          <button
            className="control"
            aria-label={commands.toggleShuffle.label}
            aria-pressed={state.shuffle}
            title={commands.toggleShuffle.label}
            onClick={commands.toggleShuffle.execute}
          >
            <Icon name="shuffle" />
          </button>
          <button
            className="control"
            aria-label={commands.previous.label}
            title={commands.previous.label}
            onClick={commands.previous.execute}
          >
            <Icon name="previous" />
          </button>
          <button
            className="control control--main"
            aria-label={state.playing ? uk.player.pause : uk.player.play}
            title={commands.playPause.label}
            disabled={!item}
            onClick={commands.playPause.execute}
          >
            <Icon name={state.playing ? 'pause' : 'play'} />
          </button>
          <button className="control" aria-label={commands.next.label} title={commands.next.label} onClick={commands.next.execute}>
            <Icon name="next" />
          </button>
          <button
            className="control"
            aria-label={uk.player.repeat[state.repeat]}
            aria-pressed={state.repeat !== 'OFF'}
            title={uk.player.repeat[state.repeat]}
            onClick={commands.cycleRepeat.execute}
          >
            <Icon name={state.repeat === 'ONE' ? 'repeatOne' : 'repeat'} />
          </button>
        </div>
        <div className="player__seek">
          <span className="player__time">{formatDuration(state.positionSec)}</span>
          <div className="player__wave">
            <Waveform
              bars={96}
              progress={progress}
              seed={item ? hash(item.track.title) : 1}
              label={uk.player.seek}
              onSeek={(f) => state.durationSec > 0 && player.seek(f * state.durationSec)}
            />
          </div>
          <span className="player__time">{formatDuration(state.durationSec)}</span>
        </div>
      </div>

      <div className="player__side">
        <input
          className="volume"
          type="range"
          min={0}
          max={1}
          step={0.05}
          aria-label={uk.player.volume}
          value={state.volume}
          onChange={(e) => player.setVolume(Number(e.target.value))}
        />
        <button className="button button--quiet" onClick={onToggleQueue}>
          {uk.player.queue}
        </button>
        <button className="button button--quiet" onClick={onToggleEq}>
          {uk.player.equalizer}
        </button>
      </div>
    </div>
  )
}

/** Each track gets its own (stable) waveform shape. */
function hash(text: string): number {
  let h = 7
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) % 997
  return 1 + h / 100
}

const PATHS: Record<string, string> = {
  play: 'M8 5v14l11-7z',
  pause: 'M7 5h4v14H7zM13 5h4v14h-4z',
  next: 'M6 6l8.5 6L6 18zM16 6h2v12h-2z',
  previous: 'M18 6l-8.5 6L18 18zM6 6h2v12H6z',
  shuffle: 'M4 7h3.5l9 10H20M4 17h3.5l2.6-2.9M13.9 9.9 16.5 7H20M18 5l2 2-2 2M18 15l2 2-2 2',
  repeat: 'M5 11V9a2 2 0 0 1 2-2h11M16 5l2 2-2 2M19 13v2a2 2 0 0 1-2 2H6M8 19l-2-2 2-2',
  repeatOne: 'M5 11V9a2 2 0 0 1 2-2h11M16 5l2 2-2 2M19 13v2a2 2 0 0 1-2 2H6M8 19l-2-2 2-2M12 10v5'
}

function Icon({ name }: { name: string }) {
  const filled = name === 'play' || name === 'pause' || name === 'next' || name === 'previous'
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
      <path
        d={PATHS[name]}
        fill={filled ? 'currentColor' : 'none'}
        stroke={filled ? 'none' : 'currentColor'}
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
