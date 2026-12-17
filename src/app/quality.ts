/**
 * The rendering tier (useApp.quality; workstream A's frame monitor is its only writer). It starts
 * from device hints and only ever goes down within a session (docs/DECISIONS.md L-008).
 */
import { FRAME } from '../design/tokens'
import type { QualityTier } from '../shared/types'

interface DeviceHints {
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

/**
 * Pure: the tier to start with. Low on devices that report little memory (Chrome's deviceMemory,
 * in GB) or ask to save data; high otherwise, and the monitor lowers it if frames are slow.
 */
export function initialQuality(nav: DeviceHints | undefined): QualityTier {
  if (!nav) return 'high'
  if (typeof nav.deviceMemory === 'number' && nav.deviceMemory < 4) return 'low'
  if (nav.connection?.saveData) return 'low'
  return 'high'
}

/** `?quality=high|low` pins the tier for QA and screenshots (the monitor then stays off). */
export function pinnedQuality(search: string): QualityTier | null {
  const q = new URLSearchParams(search).get('quality')
  return q === 'high' || q === 'low' ? q : null
}

export interface FrameMonitorOptions {
  /** smoothed frame time (ms) above which a frame counts as slow */
  slowMs?: number
  /** seconds of sustained slow frames before the tier drops */
  sustainS?: number
  /** seconds ignored at the start (shaders compiling, meshes uploading) */
  warmupS?: number
}

/**
 * A frame-time monitor: feed it each frame's duration in ms; it returns true once frames have been
 * slow for `sustainS` seconds (after a warm-up). Spikes over 250 ms (tab switches, GC pauses) are
 * ignored, and a smoothed time is used so one slow frame never counts.
 */
export function createFrameMonitor({ slowMs = FRAME.slowMs, sustainS = 2.5, warmupS = 3 }: FrameMonitorOptions = {}) {
  let elapsed = 0
  let smooth: number = FRAME.budgetMs
  let slowFor = 0
  return (dtMs: number): boolean => {
    if (!(dtMs > 0) || dtMs > 250) return false
    elapsed += dtMs / 1000
    smooth += (dtMs - smooth) * 0.08
    if (elapsed < warmupS) return false
    slowFor = smooth > slowMs ? slowFor + dtMs / 1000 : Math.max(0, slowFor - dtMs / 2000)
    return slowFor >= sustainS
  }
}
