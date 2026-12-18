# Workstream A (shell) — decisions

Entries follow the format of `docs/DECISIONS.md`. Owner of every entry: A.

## A-001 · "Drag to now" waits for Continue after the release
- Date: 2026-12-17 · Owner: A · Status: proposed (differs from BUILD_PLAN.md 4.3)
- Decision: releasing the drag sets the due date and ends the scrub, as 4.3 says, but the first run
  ends only when the user taps Continue. Until then the screen shows the week, the day and the due
  date, and dragging again replaces the date. The typed date works the same way. "I'm not pregnant"
  still goes straight home.
- Why: in 4.3 a slip of the finger becomes the due date, and nothing at home can change the due date
  except "delete everything". One more tap buys an undo for the most important answer in the app.
- State added: none. "A week is set" is derived from `dueDate !== null` while the flow is
  `onboarding{week}`.
- Alternatives: complete on release (4.3 as written); add "change due date" to settings (a new flow
  transition for a rare need).
- Medical claims: none.

## A-002 · Camera distances fitted for 390 x 844, eased orbits, dips under reduced motion
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: every camera distance (tour steps and presets) is fitted for a 390 x 844 phone with its
  panels. `portraitDistanceScale(width, height, panels)` only moves the camera farther: on narrower
  screens, and on shorter ones such as a phone browser with toolbars (390 x 664), where the same
  panels leave less height free. Flights orbit the target in spherical coordinates with `EASE.inOut`
  over `DURATION.scene × smooth / 0.9` (1.2 s by default, never over 1.5 s). They stop the moment the
  user grabs the scene. With reduced motion the camera jumps and the scene dips from the background
  for 200 ms. The legacy explorer is not scaled.
- Why: the craft bar's camera rule. A straight line between two views cuts through the body, and the
  library's spring is not an `inOut` curve. Distances in one reference unit let C and A frame once.
- State added: none (the flight is transient animation state inside `core/camera.ts`).
- Alternatives: scale by aspect only (wrong on short screens: the torso fell under the panels);
  per-preset viewport rules (more data for every step).
- Medical claims: none.

## A-003 · Panels mark the screen edge they cover; labels, the camera and tap targets avoid them
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: every Inside Nine panel carries `data-avoid` (`top`, `bottom`, `left`, `right`, or empty
  to let its position decide, so a bottom sheet on a phone becomes a right panel on a desktop).
  `LabelOverlay` turns them into `labelLayout.margins`. `CameraRig` keeps the view centre in the free
  area, and the hotspots hide when they fall under a panel. The legacy class names still work.
- Why: one rule for every screen, in place of a class list that each new panel has to join.
- State added: none (`labelLayout.margins` is the existing per-frame layout object).
- Alternatives: the legacy `.sidebar` / `.info-panel` / `.tour-bar` list.
- Medical claims: none.

## A-004 · Storage manages its own IndexedDB connection and deletes the database
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: `idb-keyval` runs on a store of our own (`createStore` semantics, database
  `inside-nine`, store `kv`). The database is created by the first save only: reading (at boot,
  or after a delete) aborts an open that would create it. It closes its connection when another tab
  deletes or upgrades the database, and it repairs a database that lost its store. "Delete everything" empties the store,
  deletes the database and removes `bf3d-lang`. Without IndexedDB the app runs from memory, and
  settings says calmly that the week resets on close. Loaded data is sanitised field by field. Saves
  are debounced (300 ms), flushed when the page hides, and never made before hydration or after a
  reset.
- Why: the plan's "delete everything leaves nothing". `idb-keyval`'s cached connection blocks a
  delete and fails after one, and a damaged record must never crash the app or show a wrong week.
- State added: none. Whether storage is persistent is a fact of the environment, read from the
  storage handle.
- Alternatives: clear the store only (leaves an empty database); the default `idb-keyval` store.
- Medical claims: none.

## A-005 · Pausing week content shows a calm home without the pregnancy
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: while `paused` (the shared scene mode is 'body'), every preset frames the whole body at
  rest and never looks for the baby or the uterus. Home becomes a screen of its own: the wordmark,
  settings, what is paused and what that means, a quiet way back, and "Something feels wrong?". It
  has no week, no baby target, no plate, no body questions (each question's scene shows the uterus
  causing the symptom), no week drag and no new dots. Pausing ends a tour that is playing. While
  paused, one derived rule (`visibleRedFlags`) decides which red flags show; by default every flag
  stays, since a safety flag is never hidden (the owner decides about "baby moving less").
- Why: the spec's pause exists for pregnancy loss; nothing about the pregnancy may keep appearing.
- State added: none (`paused` exists; the scene mode is the lead's derived value).
- Alternatives: hiding only the baby questions (an earlier draft): every other question still
  showed the womb.
- Medical claims: none.

## A-006 · "When to call" is held and calm; questions about the baby show it first
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: a body question closes on C's held `whenToCall` step. The bar draws that step in a
  calm box of its own (the red flags' soft tint, never an alarm) and puts "Something feels wrong?"
  first, opening the red flags. In the body card, a question whose beats target the baby (`fetus`,
  `cord`, `placenta`) shows its `whenToCall` above the question, with the same button inside the
  box, so a worried person reaches it without sitting through the beats. The red-flag sheet holds
  the urgent message and the signs only: no scene, no disclaimer (that is in About), within 40
  words.
- Why: "baby moving less" is a red flag. It must reach "contact your midwife or doctor now", never
  only a kicks scene.
- State added: none.
- Medical claims: E's `whenToCall`, `SAFETY`.

## A-007 · The system back gesture and Escape close one level at a time
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: while a tour, a card or settings is open, one guard entry sits in the session history.
  Back (Android, the browser) or Escape closes the top-most thing. The guard is pushed and dropped
  from the flow and the tour as they change; it is not stored.
- Why: in an installed PWA on Android, back otherwise leaves the app from the middle of a journey.
- State added: none (`isOpen()` is derived; the guard flag is a module-local handle).
- Alternatives: no history integration; mirroring the flow in the URL (a second source of truth).
- Medical claims: none.

## A-008 · The baby's size is a measured length, beside a hand drawn in its light
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: the baby card shows E's `size.lengthCm` as a measurement: a dimension line with its
  end marks and "About 26 cm" above it, at real size in CSS reference pixels while it fits. Once it
  is longer than the card, it is shown in true proportion beside an adult hand (18.5 cm), drawn as
  one line in the baby's warm light. The caption says what was measured ("Head to bottom" or "Head
  to heel"); weight shows only when the content has one.
- Why: the spec asks for real size, and a hand once the baby is larger than the screen, with no
  fruit comparisons. A dimension line reads as a length (the first draft, a glowing bar, read as a
  slider); a drawn figure would make a claim about the baby's shape.
- State added: none (the measured width is transient UI).
- The close-up above the card is framed from B's `fetusBounds` at the scene week: the camera looks
  at the baby's face (turned a little toward the front of the belly), at the distance that fits the
  whole curled body (its bounding sphere) into the part of the reference screen the card leaves free
  (`fitSphereDistance`), so the head never hides under the card and a reworked stage needs no
  change. The pregnancy parts go nearly clear and the organs fade to a ghost. The belly region is
  fitted to the uterus the same way.
- Medical claims: E's `size` (length, measure, weight).

## A-009 · Feedback: one cue per action; "arrive" is C's alone
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: every cue and vibration of the shell is played by the flow actions (`src/app/flow.ts`),
  once per user action: `pick` and `select` for a food, `open` and `close` for cards, `tap` for small
  controls, `detent` on key weeks (F's detent ticker), and `open` with the `success` vibration when
  the user taps Continue on "drag to now" and the first run lands at home. `arrive` belongs to C
  alone (a journey's ending); the shell plays nothing when a journey ends.
- Why: the craft bar's one-cue rule, with one owner for each moment.
- State added: none.
- Medical claims: none.

## A-010 · `?quality=high|low` pins the tier for QA
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: with `?quality=`, the start tier comes from the address and the frame monitor stays off.
  Without it, the tier starts from device hints (`deviceMemory` < 4 GB or Save-Data means low). It
  drops to low after 2.5 s of smoothed frames slower than `FRAME.slowMs`, ignoring the first 3 s and
  any frame over 250 ms. It never goes back up.
- Why: headless screenshots render in software and would always drop to low; QA needs both paths on
  demand.
- State added: none (an input to the existing `quality`).
- Medical claims: none.

## A-011 · The PWA asks before it updates and caches only its own files
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: `vite-plugin-pwa` with `registerType: 'prompt'`. A new version waits for the user's
  "Update" and never reloads in the middle of a journey. The precache holds the app, its icons and
  the 1.6 MB model, with the limit raised to 8 MiB. There is no runtime caching and nothing from
  another origin. The manifest, `index.html` and the first paint take their colours from the design
  tokens at build time.
- Why: offline after the first visit (the plan's integration check), and private by default.
- State added: none (the service worker's own state).
- Medical claims: none.

## A-012 · While a stop plays, its glance; the whole caption on pause, held steps in full
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: the bar renders C's step fields (`journeyStep`: `role`, `glance`, `hold`). While a step
  plays: its glance, or the title alone. On pause, or a tap on the text: the whole caption. A held
  step (the meal's ending, a question's when to call) is whole from its first frame, and what comes
  next is offered at once. A visually hidden live region always reads the whole caption. A close-up
  step shows its magnification (any effect's `mag`) with "not to scale".
- Why: the lead's pacing decision. A stop lasts about two seconds, and the bar must stay light over
  the scene.
- State added: none (`journeyText()` derives it from the step and `playing`).
- Medical claims: E's captions and glances, through C's steps.

## A-013 · Detents, typesetting and surfaces come from the feel workstream
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: the week drag uses F's `detentWeek`, `detentTicker` and `detentRest`, and a release
  settles with `damp(…, DAMPING.settle)` before the week is handed on. Every string goes through
  F's `typeset` (`t()` in `src/app/i18n.ts`). Panels use `--backdrop-panel`, sheets and settings
  rows `bgRaised`, and layers, focus, exit and stagger timing come from F's tokens. `data-quality`
  sits on `.app-shell`.
- Why: one owner of the craft language. A's first detents duplicated F's, so they are gone.
- State added: none.
- Medical claims: none.

## A-014 · The foods are drawn for the app, not taken from the platform's emoji
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: the twelve foods are one set of small illustrations (`src/app/ui/FoodArt.tsx`): soft
  shapes lit from the top left like the scene, a warm rim, a soft shadow on the plate. Every colour
  is a design token or a particle colour (`SUBSTANCE_INFO`), mixed. A food without a drawing shows
  a quiet generic dish, never an emoji, so a new food needs no new code path.
- Why: the plate is the first thing a user touches. Emoji differ on iOS, Android and Windows, some
  read wrong (a cartoon fish for salmon, kidney beans for lentils, a raw steak for beef) and clash
  with the palette.
- State added: none.
- Medical claims: none.

## A-015 · The body is the menu: home's targets glow on the body
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: home's three targets are soft, breathing lights on the body itself: the baby (on B's
  fetus anchor), your body (on the heart, where most questions start) and the plate (on the stomach,
  where a meal begins). Each is a labelled button with a 56 px touch area, reachable by keyboard and
  read by screen readers, and its label turns to the left near the right edge. Under the body there
  is only the 40-week ruler and the quiet way to the red flags; the tab bar is gone.
- Why: spec principle 4 ("the body is the menu"). The tab bar read as a generic app under a scene.
- State added: none (positions are the hotspot projection's transient layout).
- Alternatives: a quieter tab bar (still a tab bar); anchors without labels (too hard to find).
- Medical claims: none.

## A-016 · The first paint is the softly lit body and a quiet progress line
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: before any script runs, index.html already shows the soft silhouette of the body and a
  thin progress line under it, injected at build time from the same drawing the shell uses
  (`src/app/ui/silhouette.ts`, token colours). Once the scripts run, the plate appears at once
  beside the same silhouette, the line fills as the model streams (or drifts when the size is
  unknown), and the real body fades in over it. No percentage, no spinner.
- Why: the spec's first paint in under a second, with the plate; the dark screen with an orange blur
  and "100 %" read as a loader.
- State added: none.
- Medical claims: none.

## A-017 · The placenta gate: offered from week 12, mounted outside the shell's layer
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: the gate is offered (on the baby card, at the end of a meal) only from E's
  `EARLY_PLACENTA_WEEK` on (`gateOffered`), since before it the content says the placenta is still
  forming. Without the offer, the baby card simply ends with the baby's size. When
  `openPlacentaGate` declines (week content paused), the tap does nothing at all. D's overlay is
  mounted outside the shell's layer, while `tour.id === GATE_TOUR_ID`, and owns its title, tray,
  caption, legend, close button and Escape; the back gesture hands it an Escape. Inside the shell's
  layer only the shell's own surfaces take touches (named, so the rule cannot reach into another
  overlay); the full-screen wrappers let touches through to the scene.
- Why: a mature villus before week 12 would contradict the content. A broad `button` rule in the
  shell's layer once made D's screen-reader buttons swallow every tap, so no drag could start.
- State added: none.
- Medical claims: E's `EARLY_PLACENTA_WEEK`.
