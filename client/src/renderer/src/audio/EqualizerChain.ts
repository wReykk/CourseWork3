import { EQ_FREQUENCIES, clampDb, type EqSettings } from './types'

const PEAKING_Q = 1.4
/** Changes glide over ~10 ms: no clicks when a slider moves during playback (НФВ-03). */
const TIME_CONSTANT = 0.01

/**
 * The 10-band equalizer as a chain of Web Audio nodes: preamp gain → lowshelf 31 Hz → 8 peaking bands →
 * highshelf 16 kHz. The nodes are created once; settings only move their parameters.
 */
export class EqualizerChain {
  readonly input: AudioNode
  readonly output: AudioNode

  private readonly preamp: GainNode
  private readonly filters: BiquadFilterNode[]

  constructor(private readonly ctx: BaseAudioContext) {
    this.preamp = ctx.createGain()
    this.filters = EQ_FREQUENCIES.map((frequency, i) => {
      const filter = ctx.createBiquadFilter()
      filter.type = i === 0 ? 'lowshelf' : i === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking'
      filter.frequency.value = frequency
      filter.Q.value = PEAKING_Q
      filter.gain.value = 0
      return filter
    })
    let previous: AudioNode = this.preamp
    for (const filter of this.filters) {
      previous.connect(filter)
      previous = filter
    }
    this.input = this.preamp
    this.output = previous
  }

  /** `enabled: false` makes the chain transparent (0 dB everywhere); the settings themselves are kept by the model. */
  apply(settings: EqSettings): void {
    const now = this.ctx.currentTime
    this.filters.forEach((filter, i) => {
      const db = settings.enabled ? clampDb(settings.bandGains[i] ?? 0) : 0
      filter.gain.setTargetAtTime(db, now, TIME_CONSTANT)
    })
    const preampDb = settings.enabled ? clampDb(settings.preampDb) : 0
    this.preamp.gain.setTargetAtTime(10 ** (preampDb / 20), now, TIME_CONSTANT)
  }
}
