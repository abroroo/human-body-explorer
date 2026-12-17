# Body Flow 3D — architecture plan

Interactive 3D explainer of digestion and blood flow. Learning tool, not for medical use.

## 1. Asset strategy (decided after checking what's available)

| Source | Used for | License |
|---|---|---|
| **BodyParts3D v3.0** (DBCLS), real MRI-derived meshes | esophagus, stomach, duodenum, colon (+cecum, appendix), rectum, liver, gallbladder, pancreas, spleen, heart, lungs (5 lobes), trachea + bronchi, kidneys, adrenals, ureters, bladder, aorta + branches, venae cavae, iliac/renal/splenic vessels, pulmonary arteries + veins, mandible | CC BY-SA 2.1 JP: credited in the app + README; derived meshes stay CC BY-SA |
| Derived from BodyParts3D skin | translucent **torso + head hull** (voxelized, arms/legs cut, marching cubes, smoothed) | same |
| **Procedural, grown inside the real BodyParts3D volume** | **jejunum + ileum**: BodyParts3D models them as a fused cluster of blobs with no continuous lumen, so a smooth coiled tube is grown inside that exact volume (differential growth) | ours |
| Procedural (TS) | mouth (lips, tongue, teeth arch, palate), pharynx, portal vein, hepatic veins, mesenteric vein branches, hepatic artery, heart-chamber flow paths, micro-scale villus diorama | ours |

Z-Anatomy ships as large `.blend` files (no ready web meshes), so BodyParts3D is the practical open source.

`tools/build_assets.py` (Python, reproducible) does the following:
1. Decimates and smooths the meshes and groups the FMA parts into app organs.
2. Converts mm to scene units (1 unit = 10 cm, Y up, +Z anterior).
3. Extracts **flow centerlines** (3D voxel skeletons) through the gut lumen and the main vessels, plus pulmonary tree routes.
4. Writes `public/models/anatomy.gltf.json` (meshopt-compressed glTF, buffer embedded so any static host can serve it) and `src/data/centerlines.json`.

Particles and the bolus therefore travel *inside* the real anatomy.

## 2. Tech
Vite + React 19 + TypeScript + @react-three/fiber 9 + drei 10 + zustand.
- `CameraControls` (drei): orbit, wheel/pinch zoom, pan, and smooth `setLookAt` transitions for fly-to.
- All particles are `InstancedMesh` (one draw call per stream). Organ materials are shared, with no shadow maps. DPR is clamped to [1, 2].

## 3. Folder layout
```
tools/build_assets.py            STL -> GLB + centerlines
tools/shoot.mjs                  Playwright screenshots of every tour step (visual QA)
public/models/anatomy.gltf.json
src/
  core/      store.ts (zustand: visibility, selection, isolate, language, labels, tour)
             i18n.ts, paths.ts (Path3: arc-length sampling), anatomy.ts (GLB + centerline access)
             materials.ts (soft translucent organ material, highlight, peristalsis-wave shader hook)
  systems/   registry.ts                 system list + merged organ registry
             digestive/   organs.ts (facts EN/RU), Mouth.tsx, routes.ts (food route)
             circulatory/ organs.ts, Vessels.tsx (procedural vessels), routes.ts (blood graph)
             respiratory/ organs.ts
             urinary/     organs.ts, routes.ts (urine)
             helpers/     organs.ts (liver, gallbladder, pancreas)
  scene/     Scene.tsx, Body.tsx, Organs.tsx, Labels.tsx (non-overlapping leader-line labels), CameraRig.tsx
  particles/ Particles.tsx (generic instanced particles following routes; per-particle color ramps)
  tours/     types.ts                    Tour / TourStep / EffectSpec schema
             TourPlayer.tsx              clock, play/pause/next/back, speed, step camera & visibility
             effects/                    reusable effects keyed by `type`:
                                         bolus, peristalsis, churn, acid, villi micro-scene, nutrient
                                         uptake, portal flow, liver processing, blood loop, kidney
                                         filter, MMC wave, mass movement
             data/01-food-journey.ts ... 05-housekeeping.ts   (tours are pure data)
  ui/        Sidebar.tsx, InfoPanel.tsx, TourBar.tsx, Timeline.tsx, TopBar.tsx
```

## 4. Tour data model (add a tour = add one data file)
```ts
interface Tour { id: string; title: L10n; summary: L10n; steps: TourStep[] }
interface TourStep {
  title: L10n; caption: L10n;            // L10n = { en: string; ru: string }
  duration: number;                       // seconds at 1x speed
  camera: { target: Vec3 | OrganId; offset?: Vec3; distance?: number };
  systems?: SystemId[]; focus?: OrganId[]; hide?: OrganId[];
  effects: EffectSpec[];                  // { type: 'bolus', route: 'food', from: 0.12, to: 0.31 } ...
  clock?: L10n;                           // timeline label, e.g. "2–5 h"
}
```
`TourPlayer` gives each effect its step-local progress (0..1). Effects are small R3F components looked up by `type` in `tours/effects/index.ts`.

## 5. Interaction
- Click an organ: highlight it, fly the camera to it, and open the info panel (EN + RU name, 2–3 plain sentences, size/length, food transit time).
- **Isolate** shows only that organ. **Whole body** resets.
- Sidebar toggles: digestive / circulatory / respiratory / urinary / liver-pancreas helpers.
- Labels: anchors are projected each frame and stacked in left/right gutter columns sorted by height with a minimum gap, so labels never overlap. SVG leader lines join each label to its anchor. Labels can be toggled.
- Language switch EN/RU covers the whole UI and all content.

## 6. Build order (each step run + screenshotted before moving on)
1. Asset pipeline (done: GLB + centerlines verified in 2D projections)
2. Scaffold + explore mode (organs, sidebar, picking, info panel, labels, i18n)
3. Tour engine + Tour 1 Food journey → screenshot every step
4. Tour 2 Absorption zoom → 3 Portal route → 4 Circulation → 5 Gut housekeeping, each screenshotted
5. Performance pass (frame-time measurement), polish, README with credits
