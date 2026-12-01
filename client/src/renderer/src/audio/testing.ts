/** Stand-ins for Web Audio and <audio> that record what was done to them. */

export class FakeParam {
  value: number
  targets: number[] = []

  constructor(value = 0) {
    this.value = value
  }

  setTargetAtTime(target: number, _start: number, _timeConstant: number): this {
    this.targets.push(target)
    this.value = target
    return this
  }

  get lastTarget(): number | undefined {
    return this.targets[this.targets.length - 1]
  }
}

class FakeNode {
  connections: unknown[] = []
  connect<T>(destination: T): T {
    this.connections.push(destination)
    return destination
  }
  disconnect(): void {
    this.connections = []
  }
}

export class FakeGainNode extends FakeNode {
  gain = new FakeParam(1)
}

export class FakeBiquadFilterNode extends FakeNode {
  type = 'peaking'
  frequency = new FakeParam(350)
  Q = new FakeParam(1)
  gain = new FakeParam(0)
}

export class FakeAudioContext {
  currentTime = 0
  state = 'suspended'
  destination = new FakeNode()
  gains: FakeGainNode[] = []
  filters: FakeBiquadFilterNode[] = []
  sources: unknown[] = []

  createGain(): FakeGainNode {
    const g = new FakeGainNode()
    this.gains.push(g)
    return g
  }
  createBiquadFilter(): FakeBiquadFilterNode {
    const f = new FakeBiquadFilterNode()
    this.filters.push(f)
    return f
  }
  createMediaElementSource(element: unknown): FakeNode {
    this.sources.push(element)
    return new FakeNode()
  }
  async resume(): Promise<void> {
    this.state = 'running'
  }
}

export class FakeAudioElement extends EventTarget {
  src = ''
  crossOrigin: string | null = null
  currentTime = 0
  duration = NaN
  paused = true
  error: { code: number } | null = null
  loads = 0
  playCalls = 0
  pauseCalls = 0

  async play(): Promise<void> {
    this.playCalls++
    this.paused = false
  }
  pause(): void {
    this.pauseCalls++
    this.paused = true
  }
  load(): void {
    this.loads++
  }
  removeAttribute(name: string): void {
    if (name === 'src') this.src = ''
  }

  fire(type: string): void {
    this.dispatchEvent(new Event(type))
  }
  failWith(code: number): void {
    this.error = { code }
    this.fire('error')
  }
}

export const MEDIA_ERR_NETWORK = 2
export const MEDIA_ERR_DECODE = 3
export const MEDIA_ERR_SRC_NOT_SUPPORTED = 4
