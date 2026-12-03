import type { RepeatMode } from '@renderer/api/types'
import { shuffleInPlace, type Rng } from './random'

/**
 * Walks positions of a play list in some order (Iterator pattern). The player only asks "what next?";
 * sequential, shuffled and repeating orders are interchangeable objects, switched on the fly.
 *
 * - `index` — current position in the original list;
 * - `next()` — automatic move after a track ended;
 * - `skip()` — the "Наступний" button (differs from `next()` only for repeat-one);
 * - `previous()` — the "Попередній" button;
 * - `upcoming()` — the positions `skip()` will visit in this pass, without moving (the queue panel);
 * - `null` — nowhere to go.
 */
export interface PlaybackIterator {
  readonly index: number
  next(): number | null
  skip(): number | null
  previous(): number | null
  upcoming(): number[]
}

export class SequentialIterator implements PlaybackIterator {
  constructor(
    private readonly length: number,
    private position: number
  ) {}

  get index(): number {
    return this.position
  }

  next(): number | null {
    return this.position + 1 < this.length ? ++this.position : null
  }

  skip(): number | null {
    return this.next()
  }

  previous(): number | null {
    return this.position > 0 ? --this.position : null
  }

  upcoming(): number[] {
    return [...Array(Math.max(this.length - this.position - 1, 0)).keys()].map((i) => this.position + 1 + i)
  }
}

/** A random order (Fisher–Yates) with `start` first, so the track that is playing stays where it is. */
export class ShuffleIterator implements PlaybackIterator {
  private readonly order: number[]
  private position = 0

  constructor(length: number, start: number, rng: Rng) {
    const rest = [...Array(length).keys()].filter((i) => i !== start)
    this.order = length > 0 ? [start, ...shuffleInPlace(rest, rng)] : []
  }

  get index(): number {
    return this.order[this.position] ?? 0
  }

  next(): number | null {
    return this.position + 1 < this.order.length ? (this.order[++this.position] ?? null) : null
  }

  skip(): number | null {
    return this.next()
  }

  previous(): number | null {
    return this.position > 0 ? (this.order[--this.position] ?? null) : null
  }

  upcoming(): number[] {
    return this.order.slice(this.position + 1)
  }
}

/**
 * Starts a new pass when the inner iterator runs out. `make(null)` builds the iterator of a fresh pass
 * (from the first track, or a new shuffled order).
 */
export class RepeatAllIterator implements PlaybackIterator {
  private inner: PlaybackIterator

  constructor(
    private readonly make: (start: number | null) => PlaybackIterator,
    private readonly length: number,
    start: number
  ) {
    this.inner = make(start)
  }

  get index(): number {
    return this.inner.index
  }

  next(): number | null {
    return this.inner.next() ?? this.newPass()
  }

  skip(): number | null {
    return this.inner.skip() ?? this.newPass()
  }

  previous(): number | null {
    return this.inner.previous()
  }

  /** The rest of this pass; the next pass is not decided yet (a new shuffle). */
  upcoming(): number[] {
    return this.inner.upcoming()
  }

  private newPass(): number | null {
    if (this.length === 0) {
      return null
    }
    this.inner = this.make(null)
    return this.inner.index
  }
}

/** The current track again when it ends; the buttons still move through the inner order. */
export class RepeatOneIterator implements PlaybackIterator {
  constructor(private readonly inner: PlaybackIterator) {}

  get index(): number {
    return this.inner.index
  }

  next(): number | null {
    return this.inner.index
  }

  skip(): number | null {
    return this.inner.skip()
  }

  previous(): number | null {
    return this.inner.previous()
  }

  upcoming(): number[] {
    return this.inner.upcoming()
  }
}

/** The only place that decides which combination of iterators a mode needs. */
export function createIterator(
  length: number,
  start: number,
  mode: { shuffle: boolean; repeat: RepeatMode },
  rng: Rng = Math.random
): PlaybackIterator {
  const base = (from: number): PlaybackIterator =>
    mode.shuffle ? new ShuffleIterator(length, from, rng) : new SequentialIterator(length, from)
  if (mode.repeat === 'OFF') {
    return base(start)
  }
  // A fresh pass starts from the first track, or from a random one when shuffling.
  const fresh = (from: number | null) => base(from ?? (mode.shuffle ? Math.floor(rng() * length) : 0))
  const all = new RepeatAllIterator(fresh, length, start)
  return mode.repeat === 'ALL' ? all : new RepeatOneIterator(all)
}
