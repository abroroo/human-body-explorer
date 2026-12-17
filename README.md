# Body Flow 3D

An interactive 3D explainer of how the human body digests food and moves blood.
Built for learning, **not for medical use**: simplified, but organs sit in their real places,
with realistic shapes and flow directions.

## Run it

```bash
npm install && npm run dev
```

Open the address Vite prints (usually http://localhost:5173).

Production build:

```bash
npm run build && npm run preview
```

Requires Node 20.19+ (or 22.12+) and a browser with WebGL 2.

## What is inside

- **Scene**: semi-transparent torso with the mouth, esophagus, stomach, liver, gallbladder,
  pancreas, duodenum, jejunum, ileum, colon, rectum, heart, lungs, kidneys, ureters, bladder,
  aorta, venae cavae, portal, splenic, mesenteric, hepatic and renal vessels.
- **Controls**: orbit (drag), zoom (wheel or pinch), pan (right-drag). Click an organ to fly to
  it and open its card: name in English and Russian, function, size, and how long food stays there.
  The sidebar toggles each body system; *Isolate* and *Whole body* buttons; labels with leader
  lines that can be switched off; EN/RU switch.
- **Guided tours** (play/pause, next/back, speed slider, captions, timeline):
  1. **Food journey**: chewing, swallowing (epiglottis), peristalsis, stomach churning and acid,
     duodenum with bile and pancreatic juice, absorption, colon, rectum, with real timings.
  2. **Absorption zoom**: gut wall section → villi → one villus cut open: a single cell layer,
     capillaries and the lacteal; sugars and amino acids into the blood, fats into lymph.
  3. **Portal route**: mesenteric veins → portal vein → liver → a liver lobule where glucose is
     stored and toxins and caffeine change colour as they are processed → hepatic veins → heart;
     where the waste goes (bile and urine); the first-pass effect.
  4. **Blood circulation**: dark (oxygen-poor) and bright (oxygen-rich) blood around the double
     loop: veins → right heart → lungs (gas exchange) → left heart → aorta → tissues, plus the
     kidneys filtering blood into urine.
  5. **Gut housekeeping**: the migrating motor complex (cleaning waves about every 90 minutes
     between meals), the rumbling stomach, the fed pattern, and colon mass movements.

Deep links: `?tour=portal&step=4` opens a tour step; `&lang=ru` switches language.

## Project layout

```
src/
  core/        store, camera, paths (arc-length curves), model loader, i18n, materials
  scene/       canvas, organs, body hull, labels, camera rig
  systems/     organ definitions and procedural vessels, grouped by body system
  particles/   ParticleFlow: instanced particles moving through a graph of path segments
  micro/       microscopic scenes (gut wall, villi, villus, liver lobule)
  tours/
    data/      one file per tour: pure data (camera, visibility, captions, effects)
    effects/   small R3F components referenced by `type` from tour data
    flows.ts, flowsBlood.ts   particle networks (food, bile, blood, urine, air)
  ui/          sidebar, info panel, tour bar, timeline, label overlay
tools/         asset pipeline (BodyParts3D STL → compressed glTF + centerlines), screenshot script
```

**Adding a tour**: create `src/tours/data/06-name.ts` that default-exports a `Tour`
(see `src/tours/types.ts`). It is picked up automatically. Reusable effects are registered in
`src/tours/effects/index.ts`.

## Assets

The organ meshes come from **BodyParts3D**. `tools/build_assets.py` decimates and smooths them,
builds the torso hull and extracts flow centerlines. `npm run assets:compress` then compresses
the model (meshopt) into the self-contained `public/models/anatomy.gltf.json`.
The mouth, the portal, mesenteric and hepatic veins, and the microscopic scenes are stylised
procedural models.

## Credits and licences

- Organ meshes: [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/),
  © The Database Center for Life Science (DBCLS), licensed under
  [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/deed.en).
  The derived files in `public/models/` and `src/data/centerlines.json` are shared under the
  same licence.
- Libraries: React, three.js, React Three Fiber, drei, zustand, Vite (each under its own licence).

Figures in the captions (lengths, times, volumes) are typical textbook values for adults and
vary from person to person.
