# Workstream C — journeys and flows: decisions

Format: `docs/DECISIONS.md`. Code: `src/journeys/`.

## C-001 · A meal journey is a generated tour built from one recipe per stop
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: `composeMealJourney` walks `JOURNEY_STOP_IDS` and asks `STOP_RECIPES[id]` (in
  `meal.ts`) for that stop's steps; a recipe returns `null` when its stop does not apply to the
  food (no substance on that road). Stomach, portal vein, liver and heart reuse the steps of tours
  1, 3 and 4 (camera, organ looks, engine effects), the villus close-up reuses tour 2's framing;
  their own words, timing and real-time clock labels are dropped. Captions come only from E
  (`stopCaption`, `journeyEnding`); the build is pure and the tour registry entry is its memo.
- Why: one engine (L-001); adding a food, a substance or a stop is data. The rule "portal and
  liver stops skip lymph substances" is a property of the data (`absorbedVia`), not a branch.
- State added: none. The food, the week, the stop and the step are read from the active tour.
- Alternatives: a journey player of its own (a second machine); hand-written tours per food
  (12 × 8 files that drift from the content).
- Medical claims: none of C's own; `absorbedVia` (lead, NIDDK via E) decides the roads.

## C-002 · One substance-agnostic network per road, coloured per journey
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: the flows carry no colours of their own. A journey colours them with the Flow
  effect's `palette`, one colour per substance from `SUBSTANCE_INFO`, so one network serves every
  food. New flows, all through `registerFlow`: `preg:uterine@w<W>` (aortic root → aorta, its gut
  and kidney branches turning off → common iliac → uterine artery → four spiral arteries per side
  over the placental bed; most particles go on down the legs),
  `preg:cord@w<W>` (veins of the placenta → cord → umbilicus), `preg:baby@w<W>:<part|body>`
  (umbilicus → the baby's heart → the part, or every part), `preg:lymph` (lacteals → intestinal
  lymph → cisterna chyli → thoracic duct → left venous angle → SVC → right atrium),
  `journey:portal` (the legacy portal network without its colours), `journey:outflow` (left
  atrium → left ventricle → aorta, down the body and up its arch branches).
  `ensureFlow(name)` rebuilds any of them from the name alone.
- Why: colour means the same substance in every scene (craft bar); week-dependent flows carry the
  week because `flow()` caches by name (plan 11). The part is in the baby flow's name for the
  same reason.
- State added: none (named flows are a listed cache).
- Alternatives: per-food flows with kind routing (one flow per food and week; many more names);
  the legacy `portal` flow as is (it paints its own four colours, including alcohol pink).
- Medical claims: none.

## C-003 · The food's own colours in the gut villus
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: the villi stop shows the engine's villus with no `absorb` route of its own, and
  `journey:villus` draws the journey's substances on top: portal substances through a cell into
  the capillary loops and down the venule, lymph substances into the lacteal as larger packed
  droplets, on the vessels `micro/Villus.tsx` exports (`villusVessels`, `VILLUS_SHAPE`,
  `villusPoint`, `villusRadiusAt`), so the particles run inside what the scene draws.
- Why: the engine villus paints sugars gold and amino acids violet whatever the food; iron and
  folate would have changed colour between the gut and the placenta.
- State added: none.
- Alternatives: the engine's fixed colours (breaks the colour rule).
- Change request (done by the lead): export the villus' vessels; C's mirrored copy is gone.
- Medical claims: none beyond E's villi sentence ("most goes into the blood; fats go into the
  lymph").

## C-004 · The lymph road is drawn, and named once
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: `journey:vessels` draws faint, rim-lit tubes along `preg:lymph` (one merged
  geometry, one draw call, displaced once on mount) in the lacteal's colour, with one label
  ("Lymph vessels", UI string) at the portal stop, where the two roads part. Lymph substances are
  drawn there (or, for a food with no portal substance, arriving at the heart), never in the
  portal vein or the liver.
- Why: the model has no lymph vessels; particles in empty space do not read as a road. The
  portal stop is where E's sentence says "fats skip this route".
- State added: none.
- Medical claims: none of C's own.

## C-005 · Timing: 24 seconds, shared by weight and words; the ending gets its own step
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: a meal journey lasts `MEAL_SECONDS = 24` at 1x (spec: 15 to 25). Each step's share
  is its recipe weight plus 0.03 per caption word, so E's longer sentences get more time. The
  baby stop has two steps: E's baby sentence over the whole baby, then the ending (the last
  step's caption, plan 5.6), pushing in on the part, with B's `anatomy:babyFocus`.
- Why: every sentence E wrote is shown; the ending is the product's payoff and deserves its own
  moment.
- State added: none.
- Known tension: about 2 s per stop is less than reading time for a 20-word sentence. The tour
  pauses at any frame; the last step stays on screen when the tour finishes.
- Medical claims: none.

## C-006 · Early pregnancy: E's early sentences, and a thinner maternal stream
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: below E's `EARLY_PLACENTA_WEEK` (12) the captions are E's `early` variants (through
  `stopCaption`), and the uterine-artery stop draws 45 % of the particles at 60 % speed.
- Why: E's early sentences say the placenta's full blood supply builds up toward week 12; the
  picture should not show the opposite.
- State added: none.
- Medical claims: E's `stops.uterineArtery.early` and `stops.placenta.early` (needsReview with
  E's note).

## C-007 · Quality and reduced motion are read at render time
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: every particle effect of a journey goes through `journey:flow` (low quality halves
  the count; reduced motion takes 60 % of the particles at 55 % speed) and every looping engine
  effect (heartbeat, churning, chewing) through `journey:loop`, which renders nothing under
  reduced motion. Camera crossfades are A's (CameraRig).
- Why: journeys stay pure data; the render tier changes without rebuilding a tour.
- State added: none (`quality` is A's, reduced motion is the OS's).
- Alternatives: tier-specific journeys (the id would have to encode the tier).

## C-008 · Cameras fitted for the phone, computed from data
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: framings of new steps and question beats are computed from boxes (layout parts,
  organ bounds read once from the model, approximate boxes for diaphragm, spine and pelvis) for
  the 390 × 844 reference (A's CameraRig uses them as they are on phones and only moves closer on
  wide screens). Numeric targets in the mother's body go through `deformPoint`; micro scenes and
  layout points do not. The gut villus and the placental villus share one direction and
  distance (`VILLUS_VIEW`, agreed with D), aimed at each villus' centre.
- Why: tours 1 to 4 were framed for a landscape desktop; the spec's surprise needs both villi
  framed alike.
- State added: none.
- Change request (B): put diaphragm, spine and pelvis positions in `PregnancyLayout`.

## C-009 · Body questions on the same path; motion keyed by region
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: `composeQuestionJourney` makes one step per beat (paced by length, C-015), framing the
  beat's targets; `TARGET_LOOKS` says how a target is seen (x-ray, camera side) and
  `REGION_MOTION` which motion shows a region's mechanism (the baby moves for the belly, the
  stomach churns for the chest).
- Why: keyed by target alone, the baby would kick in the bladder beat that only shows where its
  head lies.
- State added: none.
- Medical claims: none of C's own.

## C-010 · A few particles stay in the liver
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: in `journey:portal`, 12 % of the particles reaching a liver branch take its dead
  ends and fade there; the rest go on to the hepatic veins. The same share for every substance.
- Why: E's liver sentence ("stores, processes and sends out"); no claim about which nutrient is
  kept.
- State added: none.

## C-011 · Journeys can be rebuilt from their id
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: `journeyFromId(tourId)` validates the food or question id and the week against the
  id lists before any content lookup and rebuilds the journey; anything else gives `null`.
  Content lookups that throw or return nothing fall back to the week's fallback ending or an
  empty caption.
- Why: generated tour ids do not survive a reload (plan 11); E's lookups may fail on unknown ids.
- State added: none.

## C-012 · Each stop sounds a climbing note; the ending arrives
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: the first step of every stop carries `journey:cue` with F's `stop` cue and
  `progress` = stop index over the last index, so the note climbs from the plate to the baby; the
  ending step carries `arrive` with the `success` vibration, once. A cue sounds when its step
  starts while the journey plays (a paused journey stepped by hand stays quiet; the journey bar's
  tap is that action's sound), and a step that React mounts twice sounds once. Silence before the
  first gesture and with feedback off is the audio layer's.
- Why: F's sound design (one tonal family, the journey's progress in pitch); A plays `arrive` only
  at the first-run hand-off to home, so a journey ending never sounds twice.
- State added: none (the last step that sounded is transient, module-level).
- Medical claims: none.

## C-013 · The heart stop shows one idea: the heart pumping the blood out through the aorta
- Date: 2026-12-17 · Owner: C · Status: accepted
- Decision: the heart stop is framed on the whole heart and the aortic arch, with the lungs'
  vessels hidden, about 60 small, dim blood particles and the food's particles larger and brighter
  on `journey:outflow` (left atrium → left ventricle → aorta and its arch branches). The heart and
  the aorta are drawn thin (`HEART_LOOK`, `look.ts`): translucent red tissue tints what is inside it,
  which drowned choline's pink in the Russian eggs run. The way the blood took through the right
  heart and the lungs is not drawn.
- Why: review of the first screenshots: 240 bloodstream particles, the pulmonary vessels and the
  food's colours together hid the food; E's sentence is about the aorta.
- State added: none.
- Alternatives: the whole double circulation (C-002's first version), which is tour 4's subject.
- Medical claims: none of C's own.

## C-014 · Each step carries its glance line; the ending is held
- Date: 2026-12-18 · Owner: C · Status: accepted
- Decision: every step of a meal journey carries `role`, the full `caption` (E's `stopCaption`)
  and, when E has one, `glance` (E's `stopGlance` for the same week, filled with `fillL10n`, so the
  early variant goes with the early caption). The last step is the ending: the full
  `journeyEnding` sentence, no glance, `hold: true`. Step time is shared by what is read while
  playing (C-017). The fields are `TourStep`'s own
  (`role`, `glance`, `hold`, added by the lead); `journeyStep()` stays for the shell until it
  reads `journey.steps[i]` directly.
- Why: L-016 (a glance while playing, the full sentence on pause, the ending held until dismissed);
  A renders, C only passes E's text through.
- State added: none (A derives which text to show from the engine's `playing`).
- Change request (lead): add `glance`, `role` and `hold` to `TourStep` (done).
- Medical claims: none of C's own; the glance lines are E's.

## C-015 · Body-question beats are paced by their length; when to call closes the scene
- Date: 2026-12-18 · Owner: C · Status: accepted
- Decision: each beat lasts the camera's settle (2 s) plus the time to read its sentence (C-017);
  beats carry their own sentence as the line shown while playing.
  A question with `whenToCall` ends on one more step: that sentence in full, `hold: true`, over
  the last beat's picture with its motion stopped.
- Why: beats run 7 to 23 words; at 5 s each the longer ones could not be read. Three beats now
  take about 20 to 30 s.
- State added: none.
- Medical claims: none of C's own; `whenToCall` is E's.

## C-016 · No journey starts while week content is paused
- Date: 2026-12-18 · Owner: C · Status: accepted
- Decision: `startMealJourney` and `startBodyQuestion` return null, and build, register and start
  nothing, while `getSceneMode()` is `'body'` (the user paused week content). The builders stay
  pure and do not read the pause.
- Why: the pause exists for people who need the pregnancy content to stop (spec, Risks); a meal
  journey or a question scene would show the uterus and the baby.
- State added: none (the pause is the profile's).

## C-017 · One reading rule: characters in the longer language, about 15 a second
- Date: 2026-12-18 · Owner: C · Status: accepted
- Decision: `reading.ts` says how long a line takes to read: its characters, in the language with
  more of them, at 15 a second. A question beat takes a settle (2 s) plus that. A meal journey
  gives each glance it shows at least that time (C-018).
- Why: review: meal steps counted English glance words while beats counted the longer language's
  words; characters track reading time across English and Russian better than words, and one rule
  keeps the two kinds of journey alike. The longer language sets the time because the journey id
  (and so the registered tour) carries no language: one journey must read well in both.
- State added: none.
- Alternatives: the active language (the id would need the language, or the tour would change
  under a language switch); words (Russian words run longer).

## C-018 · A meal journey shows about five glances, each with its full reading time
- Date: 2026-12-18 · Owner: C (lead's default, logged for the owner) · Status: accepted
- Decision: the journey stays 24 s. Every step starts at a floor (`MEAL_PACING`: 1.5 s for a stop
  shown by its title alone, 2 s for the held ending). Glances are then shown stop by stop in the
  order of `glancePriority` (a column of the stop recipe table: placenta, villi, baby, heart,
  uterine artery, portal vein, cord, stomach, liver, mouth), each raised to at least its full
  reading time while the budget lasts; one that does not fit is skipped, so a cheaper one may still
  fit. What is left goes to the pictures by recipe weight. A stop whose glance is not shown carries
  no `glance` (the bar shows its title while playing) and keeps its full `caption` for pause or tap.
  A mixed food shows five glances (villi, heart, uterine artery, placenta, baby); a food with
  fewer stops shows more.
- Why: review measured the merged code: scaling every step's reading time down to 24 s gave an
  8-word glance (about 50 characters, 3.3 s to read) only 1.6 to 2.4 s. Five readable lines beat
  ten unreadable ones; the full sentence is one tap away.
- State added: none.
- Alternatives: a longer journey (past the spec's 25 s and the first run's 30 s); a settle on top
  of each glance's reading time (five glances would not fit in 24 s; reading starts with the
  camera's flight).
- Medical claims: none of C's own.

## C-019 · The pregnancy half framed on B's anatomy
- Date: 2026-12-18 · Owner: C · Status: accepted
- Decision:
  - Uterine artery: a sphere holding the whole uterus, both arteries, the aortic bifurcation and
    where the legs' arteries go on, seen from the mother's front (`[0.3, 0.12, 1]`).
  - Cord: a sphere holding the whole cord, the placenta's middle and the umbilicus, seen from the
    front and from the side of the placenta's face, so the baby does not stand in front of it.
  - Baby: B's `fetusBounds(week)`, at `radius / sin(min(fovY, fovX) / 2)` from its middle (B's
    rule), seen from the face's side (weight 1), drawn toward the mother's front (0.6) and a
    little from above (0.3): a profile of the face early, the curled back late.
  - Ending: a sphere holding the part it names, the baby's heart and the umbilicus (the blood's way
    and where the particles come in), at least two thirds of the baby's, seen from the front and
    the part's side; for the fallback ending most of the baby.
  - Cord and baby steps ghost the mother's organs (0.05) and hide her spine and pelvis.
  - Placental villus: D's `villusCamera(week)`; the gut villus uses D's exported `VILLUS_VIEW`
    from its own centre (D owns the one framing rule; a test keeps them equal).
  - Steps only propose cameras; nothing forces the view (the shell lets the user's gesture take
    the camera while a journey keeps playing).
- Why: review on B's real anatomy: the baby close-ups filled the frame with a blob at weeks 8 and
  40 and lost the part and the particles; the late cord was tiny behind the baby; the early
  uterine-artery frame put the small, low uterus at the bottom edge under its labels.
- Not toward the face alone: B's face direction points at the mother's back early and up toward
  her ribs late, where the placenta or her organs would stand between camera and baby.
- State added: none.

## C-020 · Before week 12 the placenta stop shows the forming placenta, not the villus
- Date: 2026-12-18 · Owner: C · Status: accepted
- Decision: below E's `EARLY_PLACENTA_WEEK` the placenta stop's recipe takes its early variant:
  no `gate:villus` close-up, but B's early scene framed whole (the small forming placenta disc on
  the womb's wall, the sac from B's `sacAt`, the embryo from `fetusBounds`) with the same thin
  maternal trickle as the early uterine-artery stop (`earlyTrickle`).
  From week 12, D's villus with the food's substances crossing.
- Why: D found that at week 8 the mature villus with substances crossing contradicted E's early
  sentence (the placenta is still growing into the womb's wall; the yolk sac helps feed the baby).
  The picture must say what the sentence says and nothing more.
- State added: none (the week decides, through E's value).
- Medical claims: E's `stops.placenta.early` (needsReview with E's note).

## Route simplifications (for the clinical and anatomy reviews)

- The lymph vessels (intestinal trunks, cisterna chyli, thoracic duct, its arch into the left
  venous angle) are hand-placed from textbook anatomy relative to the model's aorta and
  oesophagus; the model has no lymphatics.
- Chylomicrons are shown as the substance's own colour, larger, rather than as fat droplets that
  carry the substance.
- The uterine artery leaves the iliac centerline where B's layout says; the internal iliac
  artery itself is not drawn. Four spiral arteries per side open over the placental bed; their
  number and places are illustrative.
- The uterine-artery stop shows the uterine arteries as one branch among several: the celiac,
  superior mesenteric and renal arteries turn off above (fainter, ending in their organs) and at
  each iliac 60 % of the particles go on down the leg, so about a quarter of the aorta's particles
  reach the womb. These shares (`AORTA_BRANCHES`, `TO_UTERUS`) are illustrative, not measured
  flows; the picture must not say that most of the mother's blood goes to the womb.
- The cord carries the food's substances in the umbilical vein only; the two arteries returning
  to the placenta are not drawn. In the baby the blood goes from the umbilicus to the baby's heart
  (where B's layout puts it) and from there to the part being built, as E's sentence says ("the
  baby's own heart pumps this blood around their body"); the umbilical vein, liver and ductus
  venosus are one arc, and the heart's own shunts are not shown (fetal circulation is spec
  phase 3).
- The liver keeps the same share of every substance (C-010); caffeine is not shown being broken
  down in a meal journey.
- Substances on the `lungs` road (oxygen) are not in any food; if one were, it would join at the
  right atrium.
- Particle speed and density are illustrative, not flow rates.
