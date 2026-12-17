// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useProfile } from '../shared/profile'

/**
 * A minimal stand-in for the Web Audio API: enough to build the graph, and it records every
 * source that starts, so the tests can tell whether a sound was made.
 */
class FakeParam {
  value = 0
  calls: string[] = []
  setValueAtTime(v: number) { this.calls.push('set'); this.value = v; return this }
  linearRampToValueAtTime() { this.calls.push('linear'); return this }
  exponentialRampToValueAtTime() { this.calls.push('exp'); return this }
  setTargetAtTime() { this.calls.push('target'); return this }
  cancelScheduledValues() { this.calls.push('cancel'); return this }
}
class FakeNode {
  connect() { return this }
  disconnect() {}
}
class FakeSource extends FakeNode {
  onended: (() => void) | null = null
  constructor(private ctx: FakeAudioContext) { super() }
  start() { this.ctx.started++ }
  stop() {}
}
class FakeAudioContext {
  static instances: FakeAudioContext[] = []
  state: AudioContextState = 'suspended'
  currentTime = 0
  sampleRate = 48000
  destination = new FakeNode()
  started = 0
  gains: { gain: FakeParam }[] = []
  constructor() { FakeAudioContext.instances.push(this) }
  resume() { this.state = 'running'; return Promise.resolve() }
  suspend() { this.state = 'suspended'; return Promise.resolve() }
  createGain() { const g = Object.assign(new FakeNode(), { gain: new FakeParam() }); this.gains.push(g); return g }
  createBiquadFilter() { return Object.assign(new FakeNode(), { type: '', frequency: new FakeParam(), Q: new FakeParam() }) }
  createWaveShaper() { return Object.assign(new FakeNode(), { curve: null, oversample: 'none' }) }
  createOscillator() { return Object.assign(new FakeSource(this), { frequency: new FakeParam(), setPeriodicWave() {} }) }
  createBufferSource() { return Object.assign(new FakeSource(this), { buffer: null }) }
  createBuffer(_c: number, length: number) { const data = new Float32Array(length); return { getChannelData: () => data } }
  createPeriodicWave() { return {} }
}

const flush = () => new Promise((r) => setTimeout(r, 0))
const setHidden = (hidden: boolean) =>
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hidden ? 'hidden' : 'visible') })

/** A fresh copy of the module (its context lives at module level) with a fresh fake. */
async function load({ hydrated = true } = {}) {
  vi.resetModules()
  FakeAudioContext.instances = []
  const audio = await import('./audio')
  const { useProfile: profile } = await import('../shared/profile')
  if (hydrated) profile.getState().hydrate(null)
  return { audio, profile, ctx: () => FakeAudioContext.instances[0] }
}

describe('audio gating', () => {
  beforeEach(() => {
    vi.stubGlobal('AudioContext', FakeAudioContext)
    setHidden(false)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    useProfile.getState().reset()
  })

  it('makes no sound and creates no context before the first gesture', async () => {
    const { audio, ctx } = await load()
    audio.playCue('tap')
    audio.playCue('arrive')
    expect(ctx()).toBeUndefined()
    expect(audio.audioRunning()).toBe(false)
  })

  it('does nothing, without throwing, where Web Audio is missing', async () => {
    vi.stubGlobal('AudioContext', undefined)
    delete (window as { AudioContext?: unknown }).AudioContext
    const { audio } = await load()
    expect(() => audio.unlockAudio()).not.toThrow()
    expect(() => audio.playCue('tap')).not.toThrow()
    expect(audio.audioRunning()).toBe(false)
  })

  it('plays once the gesture has resumed the context', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    expect(audio.audioRunning()).toBe(true)
    audio.playCue('pick')
    expect(ctx().started).toBe(2) // pick has two voices
  })

  it('stays silent until the profile has been read, then follows what was stored', async () => {
    const { audio, profile, ctx } = await load({ hydrated: false })
    audio.unlockAudio()
    await flush()
    expect(profile.getState().feedback).toBe(true) // only the default so far
    audio.playCue('tap')
    expect(ctx().started).toBe(0)
    const stored = { ...profile.getState(), feedback: false }
    profile.getState().hydrate(stored)
    audio.playCue('tap')
    expect(ctx().started).toBe(0)
    profile.getState().setFeedback(true)
    audio.playCue('tap')
    expect(ctx().started).toBe(1)
  })

  it('stays silent while the context is still suspended', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    ctx().state = 'suspended'
    audio.playCue('tap')
    expect(ctx().started).toBe(0)
  })

  it('stays silent when the user turned feedback off', async () => {
    const { audio, profile, ctx } = await load()
    audio.unlockAudio()
    await flush()
    profile.getState().setFeedback(false)
    audio.playCue('arrive')
    expect(ctx().started).toBe(0)
    profile.getState().setFeedback(true)
    audio.playCue('arrive')
    expect(ctx().started).toBe(CUES_ARRIVE_VOICES)
  })

  it('stays silent while the page is hidden, and suspends the context meanwhile', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    setHidden(true)
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(ctx().state).toBe('suspended')
    audio.playCue('tap')
    expect(ctx().started).toBe(0)
    setHidden(false)
    document.dispatchEvent(new Event('visibilitychange'))
    await flush()
    expect(audio.audioRunning()).toBe(true)
  })

  it('a later gesture heals a context the OS interrupted', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    ctx().state = 'interrupted' as AudioContextState
    window.dispatchEvent(new Event('pointerdown'))
    await flush()
    expect(audio.audioRunning()).toBe(true)
  })

  it('never plays a silent request or louder than designed', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    audio.playCue('tap', { gain: 0 })
    expect(ctx().started).toBe(0)
    const before = ctx().gains.length
    audio.playCue('tap', { gain: 5 })
    expect(ctx().started).toBe(1)
    expect(ctx().gains[before].gain.value).toBe(1) // the cue's output gain is clamped to 1
  })

  it('one user action, one cue: a lesser cue in the same moment is dropped', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    audio.playCue('pick')
    audio.playCue('tap')
    expect(ctx().started).toBe(2)
    ctx().currentTime = 0.2
    audio.playCue('tap')
    expect(ctx().started).toBe(3)
  })

  it('a more important cue in the same moment replaces the lesser one', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    const before = ctx().gains.length
    audio.playCue('tap')
    const tapOut = ctx().gains[before]
    audio.playCue('arrive')
    expect(tapOut.gain.calls).toContain('cancel')
    expect(ctx().started).toBe(1 + CUES_ARRIVE_VOICES)
  })

  it('caps how many cues sound at once', async () => {
    const { audio, ctx } = await load()
    audio.unlockAudio()
    await flush()
    for (let i = 0; i < 5; i++) {
      ctx().currentTime = i * 0.09 // outside the action window, inside the first cue's tail
      audio.playCue('stop')
    }
    expect(ctx().started).toBe(4)
  })

  it('the heartbeat waits for the week the content gives, and keeps a slow pace', async () => {
    const { audio, ctx } = await load()
    const { SCENE_FACTS } = await import('../content')
    const from = SCENE_FACTS.heartbeatStarts.fromWeek!
    audio.unlockAudio()
    await flush()
    audio.playCue('heartbeat', { week: from - 1 })
    expect(ctx().started).toBe(0)
    audio.playCue('heartbeat', { week: from })
    expect(ctx().started).toBe(2)
    ctx().currentTime = 0.5
    audio.playCue('heartbeat', { week: from })
    expect(ctx().started).toBe(2)
    ctx().currentTime = 2.1
    audio.playCue('heartbeat', { week: from })
    expect(ctx().started).toBe(4)
  })

  it('asks iOS for an ambient session, so cues never pause the user’s music', async () => {
    const session = { type: 'auto' }
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: session })
    const { audio } = await load()
    audio.unlockAudio()
    expect(session.type).toBe('ambient')
    delete (navigator as { audioSession?: unknown }).audioSession
  })
})

const CUES_ARRIVE_VOICES = 4
