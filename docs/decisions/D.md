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
- Decision: facilitated (glucose): ten small, thin carrier rings on the cell layer, tidy queues,
  one particle through each ring at an even beat: a steady stream. Active (amino acids): four thick
  pump rings that beat with a swelling glow; particles gather at the mouth and go through in a
  batch on the beat, and linger on the baby's side so it fills up. Iron: see D-013. Selective
  (DHA): three open hooks facing the mother's blood; particles run up a lane past them and are
  caught and pulled in. Free (caffeine, alcohol): no rings at all, the whole layer shimmers faintly
  in the substance's colour, particles wander through anywhere, both ways (D-014). Caffeine slows
  almost to a stop on the baby's side and stays there for about twelve seconds; alcohol is carried
  on.
- Why: the owner asked for modes that are recognisably different at a glance; each difference is
  one table row's wording made visible. Review of PR #6: in a still they must differ by form and
  arrangement too, not only by motion (D-012).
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
- Date: 2026-12-17 · Owner: D · Status: accepted (iron's bars removed in review, D-013)
- Decision: two quiet bars, Mother and Baby, appear under the caption for amino acids (the baby's
  bar ends higher: "pumped uphill") and for caffeine and alcohol (the baby's bar climbs close to the
  mother's). Shapes over eight seconds, no numbers, hidden from assistive tech (the caption carries
  the message). Glucose, iron and DHA get none: their rows and captions say nothing about levels.
- Why: "pumped uphill" and "climbs close to the mother's" are hard to read from particle density
  alone on a phone; two bars make them legible without words.
- State added: none (animation progress is local to the component).
- Alternatives: no glyph (uphill invisible); numbers (would claim measurements).
- Medical claims: none beyond the table rows. Iron first inherited the bars from the contract's old
  definition of `active`; no source backed them, so they were dropped (D-013).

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

## D-006 · A tap without a drag shows where to drag; assistive tech sends it
- Date: 2026-12-17 · Owner: D · Status: accepted (revised in review of PR #6)
- Decision: a sighted tap on a substance makes it hop and the villus glow, with the instruction
  brightened; it does not cross. Each substance also has an invisible native send button stacked
  over it (`pointer-events: none`, so it never takes a sighted tap or drag); the visible substance is
  `aria-hidden`. Activating the button (Enter, Space, a VoiceOver or TalkBack double-tap, switch
  control) sends the substance: it flies to the villus in an arc and crosses. Keyboard focus draws
  its ring round the visible substance.
- Why: "the input is the visual" for sighted users, and a complete path for everyone else. The
  first version told keyboard activation apart by `click.detail === 0`; VoiceOver on iOS delivers
  its double-tap as a pointer tap, so screen-reader users on phones could only nudge.
- State added: none.
- Alternatives: tap to send for everyone (a button standing in for the drag); a visible "send"
  button (the same); `detail === 0` only (fails with VoiceOver).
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

## D-012 · Each mode readable in a single frame
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: sites take a form per kind (thin ring: carrier; thick ring with a beating glow: pump;
  open hook facing the mother's blood: dedicated carrier; none: free). Every particle draws a short
  streak behind it along its motion, so a still shows queues standing, batches shooting through,
  lanes being caught from and particles wandering in the wall. Once on the baby's side a particle
  wears a soft ring in its own colour: it has arrived. A drop disperses within about half a second
  so the mode's arrangement takes over.
- Why: review of PR #6: in a still the six substances looked like the same coloured cloud, and the
  arrival on the baby's side vanished against the warm core.
- State added: none (velocity and arrival are simulation outputs; the streak is a shader).
- Alternatives: labels naming the mode (words instead of the visual); motion only (invisible in a
  screenshot, a thumbnail or to someone glancing).
- Medical claims: none.

## D-013 · Iron crosses through its carriers
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: iron keeps the shared mechanism `active`, but its tuning (data) draws it as six carrier
  rings passing one particle at a time, fewer and heavier than glucose's: no pump, no batch, no level
  bars, no pile-up on the baby's side.
- Why: E's sourced caption (WHO Europe) says carrier proteins in the placenta pass iron to the
  baby, which is relatively protected; nothing sourced says it is pumped uphill or that the baby's
  level ends higher. The lead split the `active` comment the same way.
- State added: none.
- Alternatives: the pump picture of amino acids (claims more than the source).
- Medical claims: E's iron caption.

## D-014 · Free diffusion goes both ways, in equal shares
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: in `free` (and `diffusion`) about one particle in ten turns back on its way in, and
  about as many diffuse back out from the baby's side; the rest cross. The baby's bar still climbs
  close to the mother's.
- Why: review of PR #6: with 28 % turning back on the mother's side only, alcohol could read as
  "the placenta filters some out", false reassurance on the one real risk.
- State added: none.
- Alternatives: no turning back (hides that diffusion is two-way).
- Medical claims: none beyond the table ("crosses freely; the baby's level follows").

## D-015 · The gate does not open while week content is paused
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: `openPlacentaGate()` returns `{ opened: false, reason: 'paused' }` and builds, registers
  and starts nothing while the scene mode is `body` (`getSceneMode()`); `preloadPlacentaGate()` loads
  nothing then. Otherwise it returns `{ opened: true, tourId }`.
- Why: the plan's pause rule (spec, Risks: pause or stop halts all week content, including after a
  loss); C's start functions refuse the same way.
- State added: none (reads the derived scene mode).
- Alternatives: leave the check to the shell only (one caller forgetting it would show a pregnancy).
- Medical claims: none.

## D-016 · The villus lit as living tissue
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: the tissue materials use the shared chunks (`GLSL_FRESNEL`, `GLSL_SUBSURFACE`) as B's
  anatomy does: a rim from the rig's cool rim light, light coming through thin tissue, a soft
  large-scale variation instead of fine grain, and a depth shade that darkens the back of the villus
  and lets the edges by the cut catch the light. The cell layer in section is graded across its
  thickness, luminous blue on the mother's side to violet on the baby's; its nuclei lie scattered
  and clustered through it, and the microvilli are a fine, uneven brush.
- Why: review: the core's brown read as muddy, the cell layer with its row of dots read as a dotted
  line, and the light was flat.
- State added: none.
- Alternatives: a post-processing bloom (a whole extra pass on phones).
- Medical claims: none.

## D-017 · The villus is fitted to the free part of the screen
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: the overlay measures the part of the screen its header and panel leave free; once the
  camera has landed, the scene keeps the authored framing if the villus fits there (ordinary phones
  never see it move), else it shrinks or grows and centres the villus there with a damped settle.
  On short landscape screens the panel docks to the right. The backdrop follows without scaling.
- Why: review: on short landscape screens the fixed framing let the panel cover the lower villus.
- State added: none (the free area and the fit are transient, `gate/view.ts`).
- Alternatives: a viewport-aware step camera (the shell owns the camera and scales its distance);
  a smaller fixed framing (wastes the phone's height).
- Medical claims: none.

## D-018 · The gate owns its one close button
- Date: 2026-12-18 · Owner: D · Status: accepted
- Decision: the gate's header holds its title and its own close button (a native button, named in
  both languages, in the tab order); Escape closes the gate, or first cancels a drag in progress.
  The shell's extra close button is being removed by A.
- Why: exactly one way out, reachable by touch, keyboard and screen reader.
- State added: none.
- Alternatives: the shell's button only (the gate's header and legend are its own; one owner).
- Medical claims: none.

## D-019 · One framing rule for the two villus close-ups (agreed with C)
- Date: 2026-12-18 · Owner: D (with C) · Status: accepted
- Decision: each villus is framed from its own centre with one shared view, `VILLUS_VIEW`
  (`dir [0.2, 0.15, 1]`, `distance 4.2`), exported from `src/gate`. `villusCamera(week)` applies it
  to the placental villus; C applies it to the gut villus and keeps a test that the two stay equal.
- Why: both villi stand about 1.6 units tall around their centre, so the same view makes the gut's
  villus and the placenta's read alike (the spec's moment of surprise). One owner of the numbers.
  The placental villus still looks a little fuller because its cut is wider (1.36 against 1.05);
  C and D agreed that is fine.
- State added: none.
- Alternatives: two sets of numbers kept equal by hand (they drift).
- Medical claims: none.
