import { afterEach, describe, expect, it } from 'vitest'
import { useApp } from '../core/store'
import { useProfile } from '../shared/profile'
import { PREGNANCY_ONLY_PART_IDS, PREGNANCY_PART_IDS, type ScenePreset } from '../shared/types'
import type { TourStep } from '../tours/types'
import { activePreset, partVisual, withoutParts, withoutPregnancyParts } from './visual'

const step: TourStep = {
  title: { en: '', ru: '' },
  caption: { en: '', ru: '' },
  duration: 1,
  camera: { target: [0, 0, 0] },
  focus: [...PREGNANCY_PART_IDS],
  effects: [],
}

describe('the scene while week content is paused', () => {
  afterEach(() => useProfile.getState().reset())

  it("hides the pregnancy, even when a step or a preset asks for it, and keeps the mother's own body", () => {
    useApp.getState().setFlow({ kind: 'home', card: { kind: 'none' } })
    for (const id of PREGNANCY_PART_IDS) expect(partVisual(id, 1, useApp.getState(), step).visible).toBe(true)
    useProfile.getState().setPaused(true)
    for (const id of PREGNANCY_PART_IDS) {
      const kept = !(PREGNANCY_ONLY_PART_IDS as readonly string[]).includes(id)
      expect(partVisual(id, 1, useApp.getState(), step).visible, id).toBe(kept)
      expect(partVisual(id, 1, useApp.getState(), null).visible, id).toBe(kept)
    }
    expect(PREGNANCY_PART_IDS.filter((id) => !(PREGNANCY_ONLY_PART_IDS as readonly string[]).includes(id))).toEqual(['diaphragm', 'spine', 'pelvis'])
  })

  it('strips the pregnancy from any preset, keeping one object per preset', () => {
    const p: ScenePreset = { id: 'home', focus: ['stomach', 'fetus', 'spine'], labels: ['uterus', 'bladder'], show: ['placenta'], xray: { uterus: 0.2, liver: 0.3 } }
    const out = withoutPregnancyParts(p)
    expect(out).toMatchObject({ id: 'home', focus: ['stomach', 'spine'], labels: ['bladder'], show: [], xray: { liver: 0.3 } })
    expect(withoutPregnancyParts(p)).toBe(out)
    expect(withoutParts(['cord', 'heart', 'pelvis'])).toEqual(['heart', 'pelvis'])
  })

  it('hands no part of the pregnancy to the scene through the active preset', () => {
    useProfile.getState().setPaused(true)
    for (const card of [{ kind: 'none' }, { kind: 'baby' }, { kind: 'plate' }, { kind: 'body', region: 'belly' }, { kind: 'safety' }] as const) {
      useApp.getState().setFlow({ kind: 'home', card })
      const p = activePreset(useApp.getState())!
      const ids = [...(p.show ?? []), ...(p.focus ?? []), ...(p.labels ?? []), ...Object.keys(p.xray ?? {})]
      for (const id of PREGNANCY_ONLY_PART_IDS) expect(ids).not.toContain(id)
      if (typeof p.camera?.target === 'string') expect(PREGNANCY_ONLY_PART_IDS).not.toContain(p.camera.target)
    }
  })
})
