/**
 * STUB (workstream B replaces it). Mounted once inside the Canvas by scene/Scene.tsx.
 *
 * Contract: draws the uterus, placenta, cord, uterine arteries, fetus, diaphragm, spine and pelvis
 * for getSceneWeek() (shared/selectors.ts; read in useFrame, no React re-render per week change),
 * at the detail of useApp.quality; looks follow
 * scene/visual.ts partVisual(); sets fx.deform from pregnancy/deform.ts when the week changes;
 * registers label names (micro/labels.ts registerLabels) and anchors (micro/common.ts
 * microAnchors) under the PregnancyPartId ids.
 */
export function PregnancyAnatomy() {
  return null
}
