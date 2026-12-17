import { describe, expect, it } from 'vitest'
import type { Vec3 } from '../core/types'
import { EARLY_PLACENTA_WEEK } from '../content'
import { villusCamera } from '../gate'
import { fetusBounds, pregnancyLayout } from '../pregnancy/layout'
import type { Journey, JourneyStopId } from '../shared/types'
import type { TourStep } from '../tours/types'
import { MIN_FOV, samplePath } from './framing'
import { buildMealJourney } from './index'
import { VILLUS_VIEW } from './look'

const WEEKS = [8, 12, 24, 32, 40]

/** the radius around the camera's target that the portrait frame holds at its distance */
const held = (s: TourStep) => (s.camera.distance ?? 0) * Math.sin(MIN_FOV / 2) + 1e-6
const dist = (a: Vec3, b: Vec3) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
const target = (s: TourStep) => s.camera.target as Vec3
const inFrame = (s: TourStep, p: Vec3) => dist(target(s), p) <= held(s)

function stop(j: Journey, id: JourneyStopId) {
  const i = j.stops.findIndex((m) => m.id === id)
  const end = i + 1 < j.stops.length ? j.stops[i + 1].step : j.steps.length
  return j.steps.slice(j.stops[i].step, end)
}

describe('framing the pregnancy half on the anatomy', () => {
  for (const w of WEEKS)
    it(`week ${w}: the whole uterus, the whole cord, the whole baby, and the ending's way`, () => {
      const L = pregnancyLayout(w)
      const B = fetusBounds(w)
      for (const food of ['salmon', 'lentils', 'coffee'] as const) {
        const j = buildMealJourney(food, w)

        const [uterine] = stop(j, 'uterineArtery')
        const { center, radii } = L.uterus
        for (let a = 0; a < 3; a++) for (const sg of [-1, 1]) expect(inFrame(uterine, center.map((v, i) => v + (i === a ? sg * radii[i] : 0)) as Vec3)).toBe(true)
        for (const art of L.uterineArteries) for (const p of samplePath(art)) expect(inFrame(uterine, p)).toBe(true)

        const [cord] = stop(j, 'cord')
        for (const p of [...samplePath(L.cord), L.placenta.center, L.fetus.umbilicus]) expect(inFrame(cord, p)).toBe(true)

        const [whole, ending] = stop(j, 'baby')
        // B's rule: radius / sin(min(fovY, fovX) / 2) from the baby's middle
        expect(dist(target(whole), B.center)).toBeLessThan(1e-6)
        expect(whole.camera.distance!).toBeGreaterThanOrEqual(B.radius / Math.sin(MIN_FOV / 2) - 1e-3)
        // the ending: the part it names, the baby's heart and the umbilicus (where the particles come in) all in frame
        const part = L.fetus.parts[j.ending!.babyPart]
        for (const p of [part, L.fetus.parts.heart, L.fetus.umbilicus]) expect(inFrame(ending, p)).toBe(true)
        expect(ending.camera.distance!).toBeLessThanOrEqual(whole.camera.distance! + 1e-6)

        // the mother's skeleton stays out of the baby and uterus close-ups; her organs are ghosts
        for (const s of [uterine, cord, whole, ending]) expect(s.hide).toEqual(expect.arrayContaining(['spine', 'pelvis']))
        for (const s of [cord, whole, ending]) {
          expect(s.systems).toBeUndefined()
          expect(s.ghost).toBeLessThanOrEqual(0.06)
        }
      }
    })

  it('frames the gut villus and the placental villus alike, through the gate\'s own framing', () => {
    for (const w of WEEKS.filter((x) => x >= EARLY_PLACENTA_WEEK)) {
      const j = buildMealJourney('oats', w)
      const [villi] = stop(j, 'villi')
      const [placenta] = stop(j, 'placenta')
      const gate = villusCamera(w)
      expect(placenta.camera).toMatchObject({ target: gate.target, dir: gate.dir, distance: gate.distance })
      expect(gate.dir).toEqual(VILLUS_VIEW.dir)
      expect(gate.distance).toBe(VILLUS_VIEW.distance)
      expect(villi.camera).toMatchObject({ dir: VILLUS_VIEW.dir, distance: VILLUS_VIEW.distance })
    }
  })
})
