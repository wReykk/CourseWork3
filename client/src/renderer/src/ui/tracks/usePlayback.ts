import { useCallback } from 'react'
import type { TrackDto } from '@renderer/api/types'
import type { PlayableItem } from '@renderer/audio/types'
import { useServices } from '@renderer/store/services'
import { useModel } from '../common/hooks'

export function catalogItems(tracks: TrackDto[]): PlayableItem[] {
  return tracks.map((track) => ({ kind: 'CATALOG', track }))
}

/** What a page needs to play a list: start it from an index, and know which track is playing now. */
export function usePlayback() {
  const { player } = useServices()
  const state = useModel(
    (cb) => player.onChange(cb),
    () => player.state
  )
  const current = state.current?.item
  const playingId = current ? (current.kind === 'CATALOG' ? current.track.id : current.track.path) : null
  const play = useCallback((items: PlayableItem[], index: number) => void player.playList(items, index), [player])
  return { play, playingId }
}
