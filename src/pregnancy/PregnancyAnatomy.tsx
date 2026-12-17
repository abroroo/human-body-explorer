import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import { useApp } from '../core/store'
import { registerLabels } from '../micro/labels'
import { PREGNANCY_PART_IDS } from '../shared/types'
import { ANATOMY_UI } from './i18n'
import { buildPregnancyScene, PART_COLORS } from './scene'

registerLabels(Object.fromEntries(PREGNANCY_PART_IDS.map((id) => [id, { name: ANATOMY_UI[id], color: PART_COLORS[id] }])))

/**
 * Mounted once inside the Canvas by scene/Scene.tsx. Draws the uterus, placenta, cord, uterine
 * arteries, the baby, diaphragm, spine and pelvis for the scene week. The week is read in
 * useFrame (getSceneWeek through live.ts), so scrubbing never re-renders React; the parts are
 * rebuilt only when the quality tier drops. Looks follow scene/visual.ts partVisual(); fx.deform
 * is kept in step with the week; label names and anchors are registered under the part ids.
 */
export function PregnancyAnatomy() {
  const quality = useApp((s) => s.quality)
  const scene = useMemo(() => buildPregnancyScene(quality), [quality])
  useEffect(() => {
    scene.attach()
    return () => {
      scene.detach()
      scene.dispose()
    }
  }, [scene])
  useFrame((state, dt) => scene.frame(state.clock.elapsedTime, Math.min(dt, 0.1), state.camera))
  return <primitive object={scene.root} />
}
