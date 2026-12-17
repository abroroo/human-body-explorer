# Workstream D (placenta gate): decisions

Entries follow the format of `docs/DECISIONS.md`. Owner of all entries: D.

## D-001 · Each substance's behaviour is data: one parameter set per mechanism
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: `src/gate/behaviour.ts` turns every `GateMechanism` of the shared contract into one
  `Transport` record (where crossing happens, how a particle gets there, how it gets through, its
  pace on the baby's side, the level glyph). A substance's behaviour is
  `MODES[GATE_MECHANISM[id]]` plus an optional line of tuning in `GATE_TUNING`. The simulation
  (`sim.ts`) and the scene read only these fields; nothing branches on a substance id.
- Why: plan rule "data over code paths". Adding oxygen, IgG or listeria later is one entry in
  `GATE_MECHANISM` (lead): their modes (`diffusion`, `late`, `blocked`, `rare`) already have
  parameters and are covered by the simulation tests.
- State added: none.
- Alternatives: one component per substance (six code paths, drift from the table).
- Medical claims: the visuals restate the spec's table only (see D-004 for levels).

## D-002 · How each mode reads at a glance
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: facilitated (glucose): ten small transporter rings on the cell layer, tidy queues,
  one particle through each ring at an even beat: a steady stream. Active (amino acids, iron): four
  larger pumps that beat on their own rhythm; particles gather at the mouth and go through in a
  batch on the beat, and linger on the baby's side so it fills up. Selective (DHA): three dedicated
  rings; particles are carried up past them by the mother's blood and visibly caught and pulled in.
  Free (caffeine, alcohol): no rings at all, the whole layer shimmers faintly in the substance's
  colour, particles wander through anywhere and some turn back (two-way). Caffeine slows almost to
  a stop on the baby's side and stays there for about twelve seconds; alcohol is carried on.
- Why: the owner asked for modes that are recognisably different at a glance; each difference is
  one table row's wording made visible.
- State added: none.
- Alternatives: one particle style with different speeds (too subtle on a phone).
- Medical claims: none beyond the table. Simplifications are listed in the pull request.

## D-003 · The drop settles in the mother's blood beside the villus
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: a drop anywhere on the villus (a generous ellipse plus 36 px) slips to the mother's
  blood just beside the villus, on the side it was let go, and blooms there; its particles use the
  transporters on their own side.
- Why: the villus is cut open toward the camera; particles blooming in front of the opening look as
  if they were already on the baby's side, which would contradict "bloods never mix".
- State added: none (the drop point is transient, `gate/view.ts`).
- Alternatives: bloom exactly under the finger (misleading, see above); a fixed drop slot (not
  physical).
- Medical claims: none.

## D-004 · A level glyph only where the table speaks about levels
- Date: 2026-12-17 · Owner: D · Status: accepted (iron flagged for review)
- Decision: two quiet bars, Mother and Baby, appear under the caption for `active` (amino acids,
  iron: the baby's bar ends higher) and `free` (caffeine, alcohol: the baby's bar climbs close to
  the mother's). Shapes over eight seconds, no numbers, hidden from assistive tech (the caption
  carries the message). Glucose and DHA get none: their rows say nothing about levels.
- Why: "pumped uphill" and "climbs close to the mother's" are hard to read from particle density
  alone on a phone; two bars make them legible without words.
- State added: none (animation progress is local to the component).
- Alternatives: no glyph (uphill invisible); numbers (would claim measurements).
- Medical claims: iron's "ends higher" comes from the shared contract's definition of `active`
  (`shared/types.ts`: "pumped uphill: the baby's level ends higher (amino acids, iron)"); the spec's
  iron row says "actively taken, with the baby given priority". Listed for E and clinical review.

## D-005 · The gate names its parts in a legend, not with leader lines
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: the gate step shows no in-scene labels; the panel shows a three-item colour legend
  (Mother's blood, Cell layer, Baby's blood) while nothing crosses. The label ids and anchors
  (`GATE_LABELS`) still exist for journeys that want in-scene labels.
- Why: at 390 px the label column has about 90 px beside the villus, so boxes overlapped their own
  anchors and the villus; the legend uses the same colours the scene uses.
- State added: none.
- Alternatives: in-scene labels (crowded on phones); none at all (the colour code unexplained).
- Medical claims: none (part names are UI strings).

## D-006 · A tap without a drag shows where to drag; Enter sends it
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: a pointer tap on a substance makes it hop and the villus glow, with the instruction
  brightened; it does not cross. Keyboard and assistive-tech activation (a click with
  `detail === 0`) sends the substance there: it flies to the villus in an arc and crosses.
- Why: "the input is the visual" (no button standing in for the drag) while keeping a full
  keyboard and screen-reader path.
- State added: none.
- Alternatives: tap to send (a button standing in for the drag); drag only (no keyboard path).
- Medical claims: none.

## D-007 · Journey close-ups draw other substances neutrally
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: `gate:villus` shows any `SubstanceId`; those outside the gate's six (folate, calcium,
  fats, ...) use `NEUTRAL`: they cross evenly anywhere on the layer, with no transporter, pump or
  level.
- Why: the spec gives no mechanism for them; any specific mode would be an invented claim.
- State added: none.
- Alternatives: draw them as facilitated (C's first suggestion): claims a mechanism.
- Medical claims: none.

## D-008 · When every transporter is busy, the blood carries the particle on
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: a particle that would wait more than 2.6 s at its site drifts up and away with the
  mother's blood instead of joining an ever longer queue.
- Why: a dropped cloud arrives all at once; without this, queues grew into long lines sticking out
  of the villus. Blood flowing past without everything crossing in one pass is ordinary.
- State added: none.
- Alternatives: unlimited queues (ugly lines); more sites (blurs the difference between modes).
- Medical claims: none.

## D-009 · A transient bridge between the overlay and the canvas
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: `gate/view.ts` is a module-level mutable object: the scene writes where the villus is
  on screen each frame; the overlay writes where the dragged substance is and where it was let go.
  Nothing subscribes to it and it is reset when the gate closes.
- Why: the drag position must not become app state (plan 4.2), but the DOM needs the villus's
  screen position to hit-test a drop and the scene needs the pointer to answer it.
- State added: none (transient UI as defined in BUILD_PLAN 4.2).
- Alternatives: a second store (state the plan forbids); raycasting from the DOM (needs the camera
  outside the canvas).
- Medical claims: none.

## D-010 · The drag follows with damp, its "give" is in the stretch
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: the held substance follows the finger with `damp(DAMPING.follow)` and settles home with
  `DAMPING.settle` (F's craft kit), never overshooting. The physical feel comes from the lift above
  the finger, a small stretch along its velocity, the swell and pull toward the villus when over
  it, and the slip into the mother's blood on release.
- Why: the first version used a spring with a little overshoot; it diverged on long frames (fixed
  with substeps) and contradicted the design system's calm curves. Damping is exact at any frame
  rate.
- State added: none.
- Alternatives: the substepped spring (more bounce, against the craft kit).
- Medical claims: none.

## D-011 · A journey close-up freezes at any frame
- Date: 2026-12-17 · Owner: D · Status: accepted
- Decision: in `gate:villus` every motion of the scene, including the tissue's sway and shimmer,
  runs on the tour clock; the interactive gate runs in real time.
- Why: craft bar, "every journey can be paused at any frame"; checked by comparing two paused
  frames pixel for pixel.
- State added: none.
- Alternatives: keep the living sway on real time (the scene would drift while paused).
- Medical claims: none.
