import { describe, expect, it } from 'vitest'
import { QUESTIONS } from '../content'
import { fitSphereDistance } from '../core/camera'
import { fetusBounds, pregnancyLayout } from '../pregnancy/layout'
import { BODY_REGIONS, type Flow } from '../shared/types'
import { scenePreset } from './presets'
import { questionsFor, regionsWithQuestions, regionTargets } from './regions'

const FLOWS: Flow[] = [
  { kind: 'onboarding', step: 'plate' },
  { kind: 'onboarding', step: 'week' },
  { kind: 'home', card: { kind: 'none' } },
  { kind: 'home', card: { kind: 'baby' } },
  { kind: 'home', card: { kind: 'plate' } },
  { kind: 'home', card: { kind: 'body', region: null } },
  ...BODY_REGIONS.map((region): Flow => ({ kind: 'home', card: { kind: 'body', region } })),
  { kind: 'home', card: { kind: 'safety' } },
  { kind: 'settings' },
]

describe('scene presets', () => {
  it('gives every flow state outside the explorer a framed look', () => {
    for (const f of FLOWS) {
      const p = scenePreset(f, 20)
      expect(p, JSON.stringify(f)).not.toBeNull()
      expect(p!.camera).toBeDefined()
      expect(p!.pickable).toBeFalsy()
    }
    expect(scenePreset({ kind: 'explore' }, 20)).toBeNull()
  })

  it('returns the same object for the same flow and week, even for an equal new flow object', () => {
    for (const f of FLOWS) {
      expect(scenePreset(f, 24.5)).toBe(scenePreset(f, 24.5))
      expect(scenePreset(JSON.parse(JSON.stringify(f)), 24.5)).toBe(scenePreset(f, 24.5))
    }
  })

  it('keeps the camera still while the week is scrubbed on "drag to now" and at home', () => {
    for (const f of FLOWS.slice(0, 3)) expect(scenePreset(f, 8)).toBe(scenePreset(f, 39))
  })

  it('frames the whole baby from its bounds at every week, looking at its face', () => {
    const baby: Flow = { kind: 'home', card: { kind: 'baby' } }
    for (const w of [8, 12, 20, 24, 32, 40]) {
      const b = fetusBounds(w)
      const cam = scenePreset(baby, w)!.camera!
      expect(cam.target).toEqual(b.center)
      expect(cam.dir!.reduce((sum, v, i) => sum + v * b.face[i], 0), `week ${w}`).toBeGreaterThan(0)
      // the bounding sphere fits the view at that distance, with room to spare
      expect(cam.distance!).toBeGreaterThanOrEqual(fitSphereDistance(b.radius, 1))
    }
  })

  it('while week content is paused, every flow shows the body at rest and never looks for the baby', () => {
    for (const f of FLOWS) {
      const p = scenePreset(f, 30, 'body')!
      expect(p.id).toBe('body:rest')
      expect(p.camera!.target).not.toEqual(pregnancyLayout(30).fetus.center)
      expect(p.focus ?? []).not.toContain('fetus')
    }
    // and the pregnancy framings come back with the mode
    expect(scenePreset({ kind: 'home', card: { kind: 'baby' } }, 30, 'pregnancy')!.camera!.target).toEqual(pregnancyLayout(30).fetus.center)
    expect(scenePreset({ kind: 'explore' }, 30, 'body')).toBeNull()
  })

  it('red flags never get a scene of their own', () => {
    expect(scenePreset({ kind: 'home', card: { kind: 'safety' } }, 20)).toBe(scenePreset({ kind: 'home', card: { kind: 'none' } }, 20))
  })

  it('a body region highlights and labels what its questions point at', () => {
    for (const region of BODY_REGIONS) {
      const p = scenePreset({ kind: 'home', card: { kind: 'body', region } }, 20)!
      const targets = questionsFor(region, false).flatMap((q) => q.beats.flatMap((b) => b.targets))
      expect(new Set(p.focus)).toEqual(new Set(targets))
      // its targets come first, then everything else it shows keeps its name too
      expect(p.labels!.slice(0, p.focus!.length)).toEqual(p.focus)
      expect(p.labels).toContain('heart')
    }
  })

  it('every look names the organs and parts it shows, never only a few', () => {
    const home = scenePreset({ kind: 'home', card: { kind: 'none' } }, 24)!
    expect(home.labels).toEqual(expect.arrayContaining(['heart', 'stomach', 'liver', 'uterus', 'placenta', 'fetus']))
    // a look limited to some systems names only what it draws
    const meal = scenePreset({ kind: 'home', card: { kind: 'plate' } }, 24)!
    expect(meal.labels).toContain('stomach')
    expect(meal.labels).not.toContain('heart')
  })
})

describe('body regions from content', () => {
  it('lists questions by region in content order and covers every question once', () => {
    const all = BODY_REGIONS.flatMap((r) => questionsFor(r, false).map((q) => q.id))
    expect(all.sort()).toEqual(Object.keys(QUESTIONS).sort())
    expect(regionsWithQuestions(false).length).toBeGreaterThan(0)
  })

  it('offers no body question at all while week content is paused', () => {
    for (const r of BODY_REGIONS) expect(questionsFor(r, true)).toEqual([])
    expect(regionsWithQuestions(true)).toEqual([])
  })

  it('collects targets without repeats', () => {
    for (const r of BODY_REGIONS) {
      const t = regionTargets(r)
      expect(new Set(t).size).toBe(t.length)
    }
  })
})
