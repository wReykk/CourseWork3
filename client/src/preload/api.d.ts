import type { ResonanceBridge } from '@shared/bridge'

declare global {
  interface Window {
    /** Exposed by src/preload/index.ts. */
    resonance: ResonanceBridge
  }
}

export {}
