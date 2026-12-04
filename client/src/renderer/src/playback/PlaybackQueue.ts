import type { RepeatMode } from '@renderer/api/types'
import type { PlayableItem } from '@renderer/audio/types'
import { createIterator, type PlaybackIterator } from './iterators'
import type { Rng } from './random'

/** One slot of the queue; `key` tells apart two slots holding the same track (React list keys, removal). */
export interface QueueEntry {
  key: string
  item: PlayableItem
}

/**
 * What plays and what comes next. The list (album, playlist, search results…) is walked by an iterator chosen
 * from shuffle/repeat; tracks added with "Відтворити наступним" / "Додати в чергу" (`upNext`) are played first.
 * Switching shuffle or repeat rebuilds the iterator from the current track without stopping it.
 */
export class PlaybackQueue {
  private entries: QueueEntry[] = []
  private queued: QueueEntry[] = []
  private iterator: PlaybackIterator | null = null
  private currentEntry: QueueEntry | null = null
  private shuffle = false
  private repeat: RepeatMode = 'OFF'
  private keySeq = 0
  private readonly listeners = new Set<() => void>()

  constructor(private readonly rng: Rng = Math.random) {}

  get current(): QueueEntry | null {
    return this.currentEntry
  }

  get list(): readonly QueueEntry[] {
    return this.entries
  }

  get upNext(): readonly QueueEntry[] {
    return this.queued
  }

  /** What follows from the list, in the order it will play (the shuffled order too). */
  upcoming(): QueueEntry[] {
    return (this.iterator?.upcoming() ?? []).flatMap((i) => this.entries[i] ?? [])
  }

  get shuffleOn(): boolean {
    return this.shuffle
  }

  get repeatMode(): RepeatMode {
    return this.repeat
  }

  setList(items: PlayableItem[], start: number): void {
    this.entries = items.map((item) => this.entry(item))
    const from = Math.min(Math.max(start, 0), Math.max(items.length - 1, 0))
    this.iterator = items.length > 0 ? this.makeIterator(from) : null
    this.currentEntry = this.entries[from] ?? null
    this.emit()
  }

  /** The next entry: queued tracks first, then the list in iterator order; null at the end (and nothing plays). */
  advance(reason: 'ended' | 'skip'): QueueEntry | null {
    const queued = this.queued.shift()
    if (queued) {
      this.currentEntry = queued
    } else {
      const index = this.iterator ? (reason === 'ended' ? this.iterator.next() : this.iterator.skip()) : null
      this.currentEntry = index === null ? null : (this.entries[index] ?? null)
    }
    this.emit()
    return this.currentEntry
  }

  back(): QueueEntry | null {
    const index = this.iterator?.previous() ?? null
    if (index === null) {
      return null
    }
    this.currentEntry = this.entries[index] ?? null
    this.emit()
    return this.currentEntry
  }

  setShuffle(on: boolean): void {
    this.shuffle = on
    this.rebuild()
  }

  setRepeat(mode: RepeatMode): void {
    this.repeat = mode
    this.rebuild()
  }

  /** Right after the current track, before anything queued earlier. */
  playNext(items: PlayableItem[]): void {
    this.queued = [...items.map((i) => this.entry(i)), ...this.queued]
    this.emit()
  }

  addToQueue(items: PlayableItem[]): void {
    this.queued = [...this.queued, ...items.map((i) => this.entry(i))]
    this.emit()
  }

  /**
   * Keeps only entries that pass `keep` (e.g. local files after logout). The current entry stays current if
   * it passes; otherwise nothing is current.
   */
  retain(keep: (item: PlayableItem) => boolean): void {
    const current = this.currentEntry
    this.entries = this.entries.filter((e) => keep(e.item))
    this.queued = this.queued.filter((e) => keep(e.item))
    const index = current ? this.entries.indexOf(current) : -1
    this.currentEntry = current && keep(current.item) ? current : null
    this.iterator = this.entries.length > 0 ? this.makeIterator(Math.max(index, 0)) : null
    this.emit()
  }

  /**
   * Swaps items for updated versions (a local track renamed in the library) without touching the order, the
   * keys or what is current. `update` returns the same object when nothing changes.
   */
  replaceItems(update: (item: PlayableItem) => PlayableItem): void {
    const swapped = new Map<QueueEntry, QueueEntry>()
    const swap = (e: QueueEntry) => {
      const item = update(e.item)
      if (item === e.item) return e
      const next = swapped.get(e) ?? { key: e.key, item }
      swapped.set(e, next)
      return next
    }
    this.entries = this.entries.map(swap)
    this.queued = this.queued.map(swap)
    this.currentEntry = this.currentEntry ? swap(this.currentEntry) : null
    if (swapped.size > 0) this.emit()
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb)
    return () => this.listeners.delete(cb)
  }

  private rebuild(): void {
    if (this.iterator) {
      this.iterator = this.makeIterator(this.iterator.index)
    }
    this.emit()
  }

  private makeIterator(start: number): PlaybackIterator {
    return createIterator(this.entries.length, start, { shuffle: this.shuffle, repeat: this.repeat }, this.rng)
  }

  private entry(item: PlayableItem): QueueEntry {
    return { key: `q${++this.keySeq}`, item }
  }

  private emit(): void {
    this.listeners.forEach((cb) => cb())
  }
}
