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

## A-008 · The baby's size is a measured line, next to a hand once it is longer than the card
- Date: 2026-12-17 · Owner: A · Status: accepted
- Decision: the baby card draws the baby's length as a warm line with a dot at each end, at real size
  in CSS reference pixels while it fits; beyond that, at true proportion beside an outline of an
  adult hand (18.5 cm, illustrative). The caption says what was measured ("head to bottom" or "head
  to heel"). Weight shows only when the content has one.
- Why: the spec asks for real size and a hand, with no fruit comparisons. A drawn figure would make a
  claim about the baby's shape, and would risk looking uncanny. A length is exactly what the content
  states.
- State added: none (the measured width is transient UI).
- The length is always E's `size.lengthCm`, never the drawn fetus, which is stylised.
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

## A-014 · The placenta gate: offered from week 12, mounted outside the shell's layer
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

## A-015 · The guide is optional: a free camera on every 3D screen
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: inside the shell one finger turns the body, a pinch or the wheel zooms (toward the
  centre), two fingers or the right button pan a little, and arrows and + / - do the same from the
  keyboard when no control has focus. A pointer that moves more than 6 px on the scene, the wheel or
  a key makes the camera the user's: any flight stops, and no tour step or preset moves it again,
  not even the next stop of a playing journey. A quiet "Follow the guide" button shows only then,
  and flies back to the guide's view (a dip under reduced motion). Starting a journey, a question,
  the gate or a card, closing a card or a journey, or the red flags, all by the user's own tap, hand
  the camera back to the guide. A tap on a visible organ flies to it from the user's current angle.
  A free camera stays outside the body (an ellipsoid inside the skin's bounds), outside the baby
  (B's `fetusBounds`), at least 15 % of the body's height from its target and within 30 units, and
  its target stays on the body. A direct camera: while a finger or button is down the view follows
  the pointer 1:1 with no smoothing (it once trailed by about 200 ms and glided for 0.3 s, which
  read as lag); the wheel, keys and the camera's own corrections settle at F's `DAMPING.follow`
  (about 55 ms), with none under reduced motion. No fling. The gate's
  camera is D's: there it keeps turn and pinch without pan, and gestures never free it. No hint
  screen.
- Why: the owner asked to look at the body from every side and to focus by choice, with the guide's
  focus as an option, never enforced.
- State added: `useCameraControl().control: 'guided' | 'free'` (core/camera.ts), in memory only,
  never persisted (a launch starts guided). It cannot be derived: whether the user has taken the
  camera is an event, not a function of the pose. The camera pose stays transient. No other flag.
- Alternatives: comparing the pose to the guide's view (drifts with damping and panel offsets); a
  tutorial screen (the spec says show, not tell). three's OrbitControls in place of camera-controls:
  not needed, since the lag was the smoothing settings, not the control, and the shell relies on
  camera-controls' focal offset (panels), target boundary and eased dolly.
- Medical claims: none.

## A-016 · The viewer controls every tour: play, pause, speed, stop by stop
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: one bar plays every tour: the body explorer's tours (the legacy tours 1 to 5) and the
  pregnancy's meal journeys and body questions. These controls are always visible:
  - back one stop, play or pause (the one filled button), next stop;
  - the stop markers, which can be tapped or dragged;
  - the speed.

  Tapping the scene never skips.
  - Speed is the engine's own `tour.speed`: 0.25, 0.5, 0.75 or 1, labelled 0.5×, 1×, 1.5× and 2×.
    The default, set once at boot, is 0.5, so today's pace is the 2× end. A choice lasts the
    session, because the engine keeps the speed across tours.
  - Stop by stop has no toggle. A stop the viewer goes to (back, next, a marker) plays once and then
    waits at its end with its whole caption. Play goes on by itself from there.
  - The only bookkeeping for this is which stop the viewer went to, held in module memory in
    `playback.ts` (not app state). It is checked against the engine's step and epoch, so a restart
    or any other jump ends it. A frame hook that runs before the engine's own pauses the engine at
    that stop's end, so the engine needs no change.
  - The whole caption shows while paused, while a chosen stop plays, and always for the explorer's
    tours (their steps have no glance).
  - Arrows turn the body unless the stop track has focus; Space plays and pauses.
- Why: the owner found the tours too fast and "an enforced way to watch". They now play at the
  viewer's pace, and stay fully interactive (free camera, tap to focus, labels) while playing or
  paused.
- State added: none. `tour.speed` and `tour.playing` are the engine's own. The chosen stop is
  module memory, derived against the engine's step and epoch.
- C: nothing needs to change. A meal journey (24 s at speed 1) now takes 48 s by default; the
  glance budget only gets more time per stop. The shell scales time through the engine speed alone.
- Medical claims: none.

## A-017 · The body explorer is the home; pregnancy is one body type
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision: the app opens on a general human body that is never pregnant (`BodyHome`). It can be
  turned, and a tapped organ flies into view with its card (what it does, size, timing, show it
  alone). The ways in are the systems: each can be shown or hidden, and the explorer's tours (food
  journey, absorption, portal, circulation, housekeeping) play under the same bar as every
  journey.
  - A calm switch, "Body | Pregnancy", sits at the top of the body home, the pregnancy's first run
    and its home (on a row of its own there).
  - Pregnancy leads to the plate (first run) or, once that is done on this device, the pregnancy's
    home. Everything there is unchanged.
  - The body type is the flow itself: Body is the existing `explore` flow (`bodyType(flow)`), and
    Pregnancy is onboarding, home and settings. The explore flow already hides every pregnancy part
    and shows the original body outline, so someone who never chooses Pregnancy never sees one, not
    even before storage is read (boot starts on the body).
  - At launch, a device that finished the pregnancy's first run opens on Pregnancy; every other
    device opens on Body. "Delete everything" returns to Body.
  - `?explore=1` opens the same body home. The legacy explorer (`App.tsx`, Sidebar, TourBar,
    InfoPanel, MicroOverlay) is removed, and its camera rules are folded into the one camera (free,
    guided by the tour step or `BODY_VIEW`). Back and Escape close an organ's card.
- Why: the owner wants to explore how the human organism works, digestion and circulation as
  systems, and pregnancy as one body type rather than the whole app.
- State added: none. The body type is derived from the flow, and the explore flow, `systems`,
  `selected` and `isolated` already existed. Not remembered: a pregnant user who switches to Body
  opens on Pregnancy next time.
- The meal journey in Body is not offered. C's generator always ends at the placenta and the baby,
  and refuses to build outside the pregnancy. The explorer's own food journey (mouth to rectum)
  covers digestion. C would need a body-only meal: `buildMealJourney(food, week, { to: 'blood' })`
  ending at the liver and the bloodstream, with no uterine stops, buildable in the explore flow.
- Medical claims: none (the organ info is the explorer's existing content).

## A-018 · The user's freedom: labels stay, every process is open, nothing moves on by itself
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision:
  - **Labels.** Labels are on by default, as in the original explorer, and one switch hides them
    (`useApp.labels`, `LabelsToggle`). The switch is in both homes and in the tour bar.
    - Every pregnancy look now names what it shows (`withLabels` in presets.ts): its own targets
      first, then the major organs of the systems it draws, then the uterus, placenta and baby.
      While paused, Labels drops the pregnancy parts.
    - Labels that do not fit the free height are not drawn over a panel. That is the only
      decluttering; nothing hides labels wholesale.
    - The body explorer keeps the original rule: every visible organ is labelled, and minor ones
      only up close.
    - During tours, Labels (the lead's) labels what each step names (`labels ?? focus`), as the
      original did.
  - **Text.** Every step shows its whole caption, playing or not; the glance is no longer used.
    The legend and the magnification note stay.
  - **Every process from home.** The body home lists the five system tours. In Pregnancy:
    - The baby (by week, and the gate from week 12) and the plate (every food's journey) are on
      the dock.
    - "Your body" lists the body questions and all five system tours.
    - The red flags stay one tap away.
    - "Set your week" (or "Change your week") sits in the home's header, whenever the user wants
      it. Its screen has a close button.
  - **No forced first run.** Pregnancy opens its home at once and asks nothing; the plate screen
    is gone.
  - **Inside a tour.** The bar lists every stop by name, so any stop is one tap away, in any
    order. A tour the user opens plays its first stop and waits; nothing moves on unless the user
    pressed play (A-016's stop rule, applied at the start too).
- Places that moved the user or the tour without being asked, and what happened to each:
  - The end of the first-run journey moved to "drag to now" (`watchTourEnd`, `flowAfterTour`):
    removed.
  - Choosing Pregnancy forced plate → journey → week: removed.
  - Opening a tour played on through every stop: now it waits after the first.
  - Kept, because the user asked or safety needs them:
    - Pausing week content ends a playing tour.
    - Switching to Body ends a pregnancy tour.
    - "Something feels wrong?" closes the question and opens the red flags.
    - "Delete everything" returns to Body.
    - Launch opens Pregnancy when the device holds pregnancy data, else Body.
- Why: the owner found the app took too much freedom from the user.
- State: no state added. Removed:
  - the `{ kind: 'onboarding', step: 'plate' }` flow (no longer reached);
  - the tour-end transition;
  - the plate screen;
  - the glance text kind.

  The lead may drop `'plate'` from the `Flow` union. `step: 'week'` stays as "set your week".
  - Boot now opens Pregnancy when `onboarded || mode !== null`, so a week dragged and then closed
    is kept.
  - Not done: resuming a tour where the user left it. `startTour` always restarts at stop 1, and
    remembering the stop would be new state.
- Medical claims: none.

## A-019 · The animation is the product: one short line, a label budget, everything else on demand
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision:
  - **Labels** follow a budget for the screen (`app/labelPlan.ts`, used by scene/Labels.tsx with
    the lead's permission).
    - Only an anchor inside the free area can carry a label: not under the header, a panel or a
      card, not off-screen, and not under a keep-out such as "Follow the guide" or the
      magnification note.
    - At most about 7 labels on a phone (fewer when the free height is short), 10 on a tablet and
      14 on a desktop.
    - The tapped or focused organ is always labelled. Then come the anchors nearest the middle of
      the free area and nearest the camera.
    - A label already shown keeps a bonus, so the set changes calmly while the body turns.
    - Each label sits beside its own anchor with a 14 px leader, on the side away from the
      middle. It moves up or down a row, or to the other side, when space is taken; otherwise it
      is not shown. Labels never overlap, and since box and anchor are both in the free area, no
      leader crosses a panel.
    - The labels switch stays the only thing that turns them all off.
  - **The tour bar** is a slim strip of two rows.
    - Row one: one small line of what is happening now (the step's `glance`, else its name) with
      the position, plus info and close buttons.
    - Row two: play or pause, the stop markers, the speed and the labels switch.
    - The whole caption, the tour's name, the real-time clock and the legend open only when the
      user taps the line or the info button.
    - "When to call" is the exception and is shown in full.
  - **Body home.**
    - A slim bar ("How the body works") rests at the bottom. The user pulls it up (tap or upward
      swipe) to see the tours, as equal rows of one-line title and summary, and the systems, as a
      2-column grid of equal chips with short names plus "All systems".
    - Turning the body puts the bar away.
    - A tapped organ flies into view with its label, and a slim bar offers "About". Its card opens
      only then.
  - **Sheets** (every card) rest at 40 % of a phone's height and rise on a tap or an upward swipe
    on the handle. On desktop they are the side panel, as before.
  - **Desktop.** The body explorer's view comes 0.72× closer on a landscape screen, so the body
    fills the height. Panels keep a sensible width.
  - **The gate's tray** comes when the camera has arrived at the villus. The overlay is mounted
    after the flight ends, instead of a second before it.
- Why: the owner's rule. People want to watch and touch, not read; one short line at most;
  nothing that covers more than a strip of the scene unless the user asks.
- State added: none (whether a sheet or the tours bar is raised is local UI state; the stop the
  viewer chose is A-016's).
- Medical claims: none.

## A-020 · Labels the user can find, ask for and read
- Date: 2026-12-18 · Owner: A · Status: accepted
- Decision:
  - **The switch.** The labels switch says "Labels", with its icon and a small on/off switch
    (`role="switch"`, `aria-checked`). It is always top right: in the header on both homes, and
    alone in the top right over a playing tour. One tap.
  - **Asking for one label.**
    - Labels off: a tapped organ shows its own label, and only that one, until the user taps
      elsewhere.
    - Labels on: the tapped organ is always among the labels.
    - A tap on an organ now chooses it in every flow (it used to only fly there outside the
      explorer). A tap on nothing lets it go, anywhere but the gate.
  - **The chosen label** is solid: text-coloured fill, background-coloured text, and a white
    leader. It reads on any organ colour.
  - **Layout.**
    - "Follow the guide" keeps left of a side sheet.
    - A card's primary action ("What crosses the placenta?") sits in a row under the content that
      never scrolls away.
    - The tour's short line wraps to two lines instead of being cut.
    - The overlay re-checks every label, box and anchor, against the panels as measured that
      frame, and hides it at once. So a panel that just opened is never drawn over.
    - On a desktop the side sheet sits under the header and hugs its content.
  - **Centring.** A panel's edge is decided by where it sits: wide panels are top or bottom; a
    narrow one against a side is that side; a narrow one in the middle is top or bottom. Before
    this, the desktop's centred tour bar counted as a left panel and pushed the view to the right.
- State added: none.
- Medical claims: none.
