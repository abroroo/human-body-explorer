# Workstream B (pregnancy anatomy and shaders): decisions

## B-001 · The baby is one soft body, meshed once, bent into eight stages
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: the baby is a smooth union of 19 soft primitives (head, face, nose, neck, chest, belly,
  rump, and three per limb) placed by a small skeleton from one row of `FETUS_STAGES` per key week
  (`src/pregnancy/fetus/stages.ts`: proportions as fractions of the length, joint angles in
  degrees, look). One template mesh is built by surface nets in a half-curled pose; for each stage
  every vertex follows its nearest primitives (like skinning) and is then projected onto the soft
  union of the primitives it is bound to, with normals from the field's gradient. All eight stages
  therefore share one topology and blend vertex by vertex with `stageBlend()`; below week 8 the
  week-8 stage is scaled down.
- Why: the brief asks for eight original, procedural stages with one topology. Signed-distance
  primitives give the soft, rounded, "clay" forms of a stylised character (no pores, no detailed
  face, eyes closed), joints blend without seams, and a new key week is a new row of numbers.
  Projecting onto a vertex's own primitives (not the whole body) keeps a forearm resting on the
  chest a crisp, natural crease instead of two surfaces fighting for the same place.
- Cost: built off the main thread in a worker (`fetus/worker.ts`; about 0.3 s for the template and
  40 to 70 ms per stage on a laptop, the stage on screen first), with an in-page fallback.
  About 9,500 vertices / 19,000 triangles (high) and 3,700 vertices (low), under the 20k budget.
- State added: none. The built meshes are a memo of a pure function of the stage table and the
  quality tier (`fetus/client.ts`), listed with the plan's caches.
- Alternatives: per-stage marching cubes cross-faded (no shared topology, and a cross-fade shows
  two half-transparent babies); hand-placed blend shapes (not procedural, slow to tune); a
  skinned mesh with non-uniform bone scales (proportion changes as large as these smear joints).
- Medical claims: none. Proportions follow the familiar course of growth and are listed as
  approximations in the pull request.

## B-002 · Organ displacement: per-organ offsets plus a push out of the uterus, zero on the great vessels
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: the field (`src/pregnancy/field.ts`) is (1) a Gaussian blend of 24 named anchors, each
  with an offset at term and a growth curve by week (`data/organs.ts`), then (2) a push of what is
  left out of the uterus egg: up, sideways and back above its equator, straight out below it, never
  forward into the belly wall, then (3) faded to zero within 0.24 units of the aorta, iliac
  arteries and venae cavae. It exists twice, in JS (particles, bolus, camera targets, bounds) and
  in GLSL (organ meshes), from one set of constants. Organ meshes take the field's rigid part at
  their label anchor as a mesh offset (so framing, labels and picking follow) and the rest in the
  vertex shader; bounds refresh once the week settles (0.25 s), so a drag does no per-frame CPU
  work beyond 30 field evaluations.
- Why: the uterus is the one thing that moves the organs, so its own shape drives most of the
  displacement, and organs can never overlap it at any week (tested). Anchors carry the effects
  the product explains: diaphragm up about 4 cm, stomach pushed up, bladder pressed early and again
  at term.
- State added: none (`fx.deform` and the shared uniforms are caches of the scene week, `live.ts`).
- Alternatives: moving each organ rigidly (the bowel cannot get out of the way of a term uterus);
  CPU deformation of 140k vertices per week change (tens of ms per frame while scrubbing); a 3D
  displacement texture (one more resolution trade-off, and JS and GPU would no longer agree
  exactly between texels).
- Medical claims: illustrative displacement, not measured; the "4 cm" diaphragm rise is a common
  textbook figure, drawn not claimed (no on-screen text).

## B-003 · Where the uterus sits: by this model's landmarks, from the fundal-height rule
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: the uterus is an egg (wider top, longer lower half bent back toward the sacrum) whose
  rows by week (`data/growth.ts`) put the fundus just above the pubic bone at 12 weeks, halfway to
  the navel at 16, at the navel at 20, near the xiphoid at 36, a little lower at 40; it stays in
  front of the aorta and vena cava. Landmarks were measured on this model: pubic symphysis top
  about y −3.15 (the bladder sits behind it), navel about y −1.72 (a dip in the skin at the level
  just above the aortic bifurcation, y −1.89), xiphoid about y −0.05.
- Why: the clinical landmarks are what people know ("at the navel at 20 weeks"), and they hold on
  this model's proportions, where centimetre fundal heights would not.
- State added: none.
- Alternatives: centimetres of fundal height (the model's torso is not a measured pregnant body).
- Medical claims: none shown on screen. The landmark timings are standard obstetric teaching;
  listed as approximations for review.

## B-004 · The baby's drawn length comes from the content, capped so it always fits
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: the drawn crown-rump length at each key week is the content's NHS length
  (`WEEKS[k].size`; head-to-heel converted with `CRL_PER_CROWN_HEEL` = 0.68), times a fit factor
  (`FETUS_FIT_ROWS`), and never more than the longest length at which that stage's curled body
  stays inside the uterus's inner wall (found by bisection, pure). The turn to head-down finishes
  at `SCENE_FACTS.headDown.fromWeek` (32), over `HEAD_DOWN_TURN.weeks` (6) before it; the baby lies
  on its side, its profile toward the viewer.
- Why: E owns sizes and timings; B draws them. The cap makes "the baby pokes through the wall"
  impossible for any table edit.
- State added: none.
- Alternatives: hard-coded drawn lengths (two sources for one fact).
- Medical claims: E's (sizes, head-down week). The 0.68 ratio and the fit factors are drawing
  choices, listed.

## B-005 · The body outline is reshaped into a woman's and grows a belly as two GPU-blended shapes
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: the skin mesh is reshaped once (narrower shoulders and waist, fuller hips, a slimmer
  neck, breasts, a smooth pubic area) and, for ten weeks (`HULL_WEEKS`), given a belly: every skin
  point inside the uterus egg plus a wall (13 to 15 mm of tissue) is pushed out to it with a smooth
  maximum, so the bump flows into the body; breasts grow a little with the weeks. The shader blends
  the two shapes around the scene week; each shape is computed on first use (about 4 ms) and kept.
  In the legacy explorer the original outline is drawn.
- Why: the brief: a body a pregnant user recognises as hers, within the stylisation. Belly and
  uterus come from the same egg, so the bump always covers the uterus (tested).
- State added: none (memo of a pure function of the week).
- Alternatives: a vertex-shader belly (normals for the rim glow would need analytic derivatives);
  morph targets for all ten weeks at once (2.9 MB of GPU memory, built before the first frame).
- Medical claims: none.

## B-006 · Living tissue looks: one shader vocabulary, colour carries meaning
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: all parts are standard three.js materials patched through `src/shaders` (new anchors:
  normal, end of vertex, final colour; new chunks: rotate, segment distance, subsurface glow), so
  they take whatever light rig A sets. The baby: warm subsurface glow (rim plus light through thin
  parts, `COLOR.baby`), rosy and see-through early, peach later; closed eyes drawn as a soft lid
  curve; a dissolve (alpha hash) for fades so it never turns see-through. Uterus: a translucent,
  rim-lit membrane drawn twice (warm, lit cavity behind; outer wall in front). Placenta: maternal
  side `bloodPoor`, fetal side deep maroon with branching vessels and a cool `gate` sheen. Cord:
  pearly jelly with one warm vein and two cooler arteries spiralling. Arteries: `bloodRich`.
  Bones: soft ivory, partly transparent so they never dominate.
- Why: craft bar, lighting and materials; the plan's colour meanings.
- State added: none.
- Alternatives: a ShaderMaterial per part with its own lighting (would ignore A's light rig).
- Medical claims: none.

## B-007 · Idle life and kicks are shader rotations, off with reduced motion
- Date: 2026-12-17 · Owner: B · Status: accepted
- Decision: eight motion channels (head, arms, legs, knees, breathing) rotate parts of the baby
  about joints taken from the stage skeletons, with weights from the template binding; the renderer
  sets small slow angles each frame (no allocations). `anatomy:kick` straightens one leg on the tour
  clock (so it pauses with the tour) and lifts the uterus wall where the foot lands;
  `anatomy:babyFocus` lights the part and streams the substance's particles from the umbilicus
  (counts and speeds from F's `REDUCED_MOTION` and `LOW_QUALITY`). With reduced motion: no idle
  loops, no pulsing glows, half-strength kicks.
- Why: a gentle, living baby without an animation system; the plan's reduced-motion rules.
- State added: none (`pregnancyFx` is transient per-frame effect output, like `fx`).
- Alternatives: a skinned mesh (heavier, and the stages already blend by vertex).
- Medical claims: none; fetal breathing movements are drawn as gentle rhythm, not claimed.

## B-008 · The baby's skin: warm translucency instead of matte clay, folds as deeper skin
- Date: 2026-12-18 · Owner: B · Status: accepted
- Decision: the baby uses a physical material with a velvety sheen, a warm fresnel rim, a warm
  band where light bleeds past the terminator (the key light's direction in view space), inner
  glow through thin parts, and a per-stage fold term baked in the mesher (a short SDF march along
  each normal) that turns creases into deeper, redder, softly glowing skin. The back of a fold is
  lit like its front, so a fold never shows as a dark slit.
- Why: review round 1: matte "vinyl" skin and dark crease marks that read as cuts. A pregnant
  viewer must never see something that looks like a wound.
- State added: none (the fold term is part of each stage mesh).
- Alternatives: a transmission pass (a second render of the scene, too heavy for phones); screen-space
  AO (a post pass); hiding creases by smoothing (blurs head and limbs into dough).
- Medical claims: none.

## B-009 · Held translucency is blended over a depth pre-pass; the dissolve is only for fades
- Date: 2026-12-18 · Owner: B · Status: accepted
- Decision: the baby is opaque; while its opacity changes it dissolves (alpha hash); when a step
  holds it translucent (C x-rays it at 0.3 to 0.6), it is blended over a depth-only twin drawn
  after every other opaque object, so only its nearest surface shows, never its folds from inside,
  and what lies behind it (placenta, organs) still shows through.
- Why: the hash read as sand-like static when held; plain blending showed the inside of folds.
- State added: none (the mode is derived each frame from the part's target and current opacity).
- Medical claims: none.

## B-010 · Framing data for the baby: fetusBounds(week)
- Date: 2026-12-18 · Owner: B · Status: accepted
- Decision: `fetusBounds(week)` (src/pregnancy/layout.ts) gives the baby's centre, a sphere radius
  holding the whole curled body, and its face and head directions; the distance that fits it is
  `radius / sin(min(fovY, fovX) / 2)`.
- Why: review round 1: close-ups cropped the term baby; journeys frame it from data, not guesses.
- State added: none (memo by week).
- Medical claims: none.

## B-011 · Paused week content shows a woman's body without a pregnancy
- Date: 2026-12-18 · Owner: B (with the lead's SceneView) · Status: accepted
- Decision: in scene mode 'body' (shared/selectors.ts), the displacement field is off (organs and
  diaphragm at rest, `fx.deform` null), the pregnancy-only parts are hidden by the shared layer,
  diaphragm, spine and pelvis stay, and the outline is a third derived shape: the woman's outline
  with a flat belly (`hullShape`, `womanOutline`). No state of B's own.
- Why: the spec's "pause or stop" for pregnancy loss: the scene must never show a pregnancy then.
- Medical claims: none.

## B-012 · An embryo that looks like one; late stages that read
- Date: 2026-12-18 · Owner: B · Status: accepted
- Decision: weeks 8 and 12 have a much larger head, a deep C-curl, paddle-like hands and feet and
  no face; weeks 28 to 40 have less union smoothing, slimmer limbs and knees kept lower, so head,
  back and folded limbs stay distinct. The placenta moved to the back wall (seen as posterior from
  the side), lobed, warm and partly translucent with a pearly cord insertion; the cord is a soft,
  translucent rope with a faint spiral of vessels.
- Why: review round 1 (a miniature baby at 8 and 12, dough at 28 to 40, a dark lid of a placenta,
  a hose of a cord).
- Medical claims: none; proportions remain drawn approximations.
