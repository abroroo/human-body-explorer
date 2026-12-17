/**
 * The audio layer: short, soft, procedurally synthesised cues (Web Audio, no audio files).
 * Owner after the foundation: workstream F, which replaces `synthesize`. The gating below is the
 * contract: silent until the first user gesture (browsers require it, and the product must never
 * make a sound uninvited), silent when the user turned feedback off, silent while the page is
 * hidden.
 *
 * State: the AudioContext's own state is the only audio state (running or not); nothing is
 * mirrored into a store. The on/off preference is useProfile().feedback.
 */
import { useProfile } from '../shared/profile'
import type { CueId } from '../shared/types'

let ctx: AudioContext | null = null

/**
 * Call from inside a user gesture handler (the shell does it once, on the first pointerdown or
 * keydown). Creates or resumes the context; safe to call again.
 */
export function unlockAudio() {
  if (typeof window === 'undefined' || !('AudioContext' in window)) return
  ctx ??= new AudioContext({ latencyHint: 'interactive' })
  if (ctx.state === 'suspended') void ctx.resume()
}

export const audioRunning = () => ctx?.state === 'running'

/** Plays a cue now if allowed; otherwise does nothing. Never throws. */
export function playCue(id: CueId, opts: { gain?: number } = {}) {
  if (!ctx || ctx.state !== 'running') return
  if (!useProfile.getState().feedback) return
  if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return
  try {
    synthesize(ctx, id, opts.gain ?? 1)
  } catch {
    /* a missing cue must never break the app */
  }
}

/** STUB (F replaces it): builds and starts the nodes of one cue on `ctx.destination`. */
function synthesize(_ctx: AudioContext, _id: CueId, _gain: number) {}
