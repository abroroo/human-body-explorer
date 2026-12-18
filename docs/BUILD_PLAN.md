# Inside Nine — build plan

Dec 17, 2026 · lead engineer

Inside Nine is meant to be a flagship: the bar is Apple Health, Pixar, Headspace, an Apple Design
Award. This plan splits the build of `docs/PRODUCT_SPEC.md` into six workstreams (A to F) that work in
parallel in separate git worktrees and merge in a fixed order. The spec is the floor, not the
ceiling; it is the source of truth for *what*. This file is the source of truth for *who owns which
file*, *which state exists*, *which interfaces connect the pieces* and *how good is good enough*.
If this file and the code in `src/shared/` disagree, the code wins and the lead fixes this file.
Decisions and their reasons are logged in `docs/DECISIONS.md`.

Read in this order: 1 (rules), 3 (ownership), 4 (state model), 5 (interfaces), 6 (craft bar), your
own brief in 7, then 11 (what the existing code does that will surprise you).

## 1. Rules for every workstream

**Product rules (spec, Principles). Acceptance criteria, not advice. They win every trade-off
against ambition: wow comes from depth and craft, never from clutter.**

1. **Show before ask.** First value in under 30 seconds with zero input. No question before the user
   has seen a meal reach the baby.
2. **The input is the visual.** Data is entered by touching the scene: the plate, the body, the
   week drag. No forms and no date pickers, except the one typed due-date fallback the spec allows.
3. **One idea per screen.** At most about 40 words on screen at once (title plus caption), one tap
   to go deeper. `MAX_WORDS_PER_SCREEN` and `wordCount()` are in `src/shared/text.ts`; tests use them.
4. **Calm tone.** No red alerts or words like “dangerous” for ordinary foods. Real risks (alcohol,
   listeria, raw fish) are stated plainly, once, with the why. Red flags (bleeding, severe pain,
   reduced movements, fever) always show “contact your midwife or doctor now”, never a scene.
5. **Private by default.** No account, no analytics SDK, no tracker, no third-party request of any
   kind, no downloaded fonts. The only network traffic is the app's own static files. User data
   lives only in IndexedDB on the device.
6. **Mechanism, not rules.** Every “eat more” or “avoid” shows the why in the body.
7. **Medical accuracy.** Every medical sentence comes from `src/content/` (workstream E) with its
   sources. No other workstream writes medical claims; UI strings are fine. Nothing is invented: a
   claim without an ACOG, NHS, WHO or NIH source is marked `needsReview: true` or left out.

**State rules (section 4).** Store the minimum; derive the rest with pure functions; one
discriminated union per flow, never a set of booleans that together mean a mode; component-local
state only for transient UI. A workstream may not add state that is not in the inventory of
section 4 without listing it in its pull request.

**Engineering rules.**

- **Stay inside the files you own (section 3).** Need a change elsewhere? Work around it in your own
  files and list the request in your pull request; the lead applies it at integration.
- **Do not change `package.json` or `package-lock.json`.** Every dependency was added up front
  (section 10). If you truly need another, say so at the top of your pull request. Never run
  `npm install <pkg>` in a worktree.
- **Do not edit `src/shared/`.** It is the contract. Wrong or missing type: say so in your pull
  request.
- **Data over code paths.** Weeks, foods, substances, stops, questions and their behaviour come from
  the id lists and data tables; adding a food or a key week must need no new branch in code.
  Switch on data, not on ids (no `if (food === 'salmon')`).
- Every user-facing string is an `L10n` (`{ en, ru }`), rendered with `tr()`; both languages are
  required by the type.
- `npm test` and `npm run build` pass before every pull request, including
  `src/shared/contract.test.ts`, which checks the contract still holds.
- Decisions that go beyond this plan are logged in your own `docs/decisions/<letter>.md` (section 3)
  with the reason they earn their place.
- **Screenshots in git:** at most about 30 per pull request, as JPEG, a few MB in total. Git history
  keeps every copy of every image for good, so commit only the shots a reviewer needs to judge the
  change. The full every-screen set is produced once, at integration QA (section 12), not per pull
  request.

**Git rules.**

- **Author:** every commit is `Abror <58139056+abroroo@users.noreply.github.com>`. Do not change git
  config; pass it per commit:
  `git -c user.name=Abror -c user.email=58139056+abroroo@users.noreply.github.com commit -m "…"`.
- **Committer:** the committer must be the same `Abror <58139056+abroroo@users.noreply.github.com>`
  as the author, on every commit, merges included (the `-c` flags above set both; a
  `GIT_COMMITTER_*` variable or a rebase run without them does not). Check both fields before
  pushing: `git log --format='%h %an <%ae> | %cn <%ce>'`. A pull request with any other committer is
  not merged until it is fixed.
- **Account:** push only with the owner's personal GitHub account. Before every push run
  `gh auth status` and check that `abroroo` is the active account. If it is not, stop and report;
  never push with the `Adam_imagogit` work account and never run `gh auth switch`.
- **Atomic commits:** one logical change per commit, and every commit builds and passes the tests on
  its own (`npm run build && npm test`). Single-line messages; no mention of AI or code-generation
  tools; no `Co-Authored-By` trailer. The integration branch is never rewritten; a workstream
  rewrites its own unmerged branch only to rebase it or fix its commits before merge.
- **Pull requests:** work is handed over and merged only through pull requests. Push your branch as
  `inside-nine/<letter>-<name>` and open a pull request against the integration branch
  `claude/admiring-babbage-9qo6nk`, never against `main`
  (`gh pr create --base claude/admiring-babbage-9qo6nk`). Never merge your own pull request. The
  body follows section 13 and ends with the line
  `🤖 Generated with [Claude Code](https://claude.com/claude-code)`; commit messages still carry no
  such mention. Every `gh` call runs as `abroroo`, like every push.

**Agent rule.** Any sub-agent or reviewer session runs on Opus only, never Fable: set the model to
`opus` explicitly, and never use the `fork` agent type (a fork inherits the parent's model).

## 2. Defaults taken

From the spec's **Assumptions** section:

| Assumption in the spec | What the build does |
| --- | --- |
| The pregnant person is the primary user; the partner joins by link | Builds the pregnant-user and guest paths. `'partner'` exists in `ProfileData.mode` but has no UI (spec phase 2). |
| A weekly learning product with light tracking, not a daily tracker | No meal logging, nutrient dots, recap or reminders (spec phase 2). The plate only starts journeys. Content is keyed by week. |
| A full pivot: today's five tours return inside meal journeys and body questions | The Body Flow 3D explorer is not in the product UI; it stays at `?explore=1` for QA. Tours 1 to 4 are reused as journey steps; tour 5 is unused. |

Lead defaults where the spec is silent (each is in `docs/DECISIONS.md`; the owner can overrule).
The owner confirmed the 12 foods, the 5 body questions and the 200 mg caffeine default (L-010,
L-011); the team lead confirmed F as a sixth workstream (L-006).

| Topic | Default |
| --- | --- |
| Scene week before the user sets theirs (first run, guest) | `DEFAULT_WEEK = 20` |
| Week numbering | “week N” = N completed weeks (N+0 to N+6); the due date is 40+0 |
| Scene range | weeks 4 to 40; later dates show 40 |
| Content for a week | nearest key week, ties to the earlier one (bands in 5.2) |
| The 12 foods | the spec's plate five (eggs, lentils, salmon, yogurt, coffee) plus spinach, beef, oats, milk, orange, broccoli, bread |
| The 5 body questions | heartburn and short of breath (chest), back pain (back), peeing often (bladder), kicks (belly) |
| Guideline numbers that differ by country | the value ACOG and NHS share (for example 200 mg caffeine), citing both; region setting is spec phase 2 |
| Analytics, notifications | none in the first build (no server) |
| “Pause or stop” week content (spec, Risks) | in settings from the first build |
| Sound and vibration | one preference, `feedback`, on by default; sound still waits for the first user gesture |
| BodyParts3D credit (CC BY-SA 2.1 JP) | visible in settings → about; the licence requires it |
| Language preference | stays in `localStorage` (`bf3d-lang`) so the first paint is in the right language; “delete everything” clears it |
| Baby at real size | CSS reference pixel (96 per inch), not calibrated per device |
| Early weeks | before week 12 journey stops may use an `early` caption (E, with sources): the placenta's blood supply is still forming |

## 3. Ownership

Each path has exactly one owner. “Lead” files are frozen while the workstreams run.

| Path | Owner |
| --- | --- |
| `src/app/**` (shell, screens, `presets.ts`, storage), `src/main.tsx`, `src/App.tsx` (legacy explorer for `?explore=1`), `src/styles.css`, `src/ui/**` (legacy UI and `LabelOverlay`), `src/scene/Scene.tsx`, `src/scene/CameraRig.tsx`, `src/core/camera.ts`, `index.html`, `vite.config.ts`, `public/**` except `public/models/**`, `docs/decisions/A.md` | **A** shell |
| `src/pregnancy/**`, `src/shaders/**`, `src/scene/Organs.tsx`, `src/scene/BodyHull.tsx`, `docs/decisions/B.md` | **B** anatomy |
| `src/journeys/**`, `docs/decisions/C.md` | **C** journeys |
| `src/gate/**` (including `store.ts`), `docs/decisions/D.md` | **D** gate |
| `src/content/**`, `docs/decisions/E.md` | **E** content |
| `src/design/**` (tokens, motion, CSS variables), `src/feedback/**` (audio, haptics), `docs/decisions/F.md` | **F** feel |
| `src/shared/**`, `docs/BUILD_PLAN.md`, `docs/DECISIONS.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts`, `.gitignore`, `tools/perf.mjs` | Lead |
| Engine files the lead changed for this build, now frozen: `src/core/store.ts`, `src/core/fx.ts`, `src/core/anatomy.ts`, `src/particles/ParticleFlow.tsx`, `src/tours/index.ts`, `src/tours/TourRuntime.tsx`, `src/tours/effects/index.ts`, `src/tours/effects/Flow.tsx`, `src/tours/effects/Bolus.tsx`, `src/tours/effects/Motion.tsx`, `src/micro/labels.ts`, `src/scene/visual.ts`, `src/scene/Labels.tsx` | Lead |
| Everything else: the rest of `src/core/`, `src/systems/`, `src/micro/`, `src/particles/`, `src/tours/`, `src/data/`, `public/models/`, `tools/shoot.mjs`, `tools/*.py`, `README.md`, `PLAN.md`, `docs/PRODUCT_SPEC.md` | Frozen, read and import only |

Stubs exist at every path another workstream imports (5.9), so each worktree builds alone from day
one. Replace stub bodies; keep exported names and signatures. Token, cue and haptic *names* are a
contract too; their values are F's to tune.

**Changes to lead-owned files during the build.** `src/shared/types.ts` stays lead-owned. The lead
gave workstream E one-off permission to change it twice, and nobody else edits it:

1. `1d93fb3` (merged with E): `size.weightG` may be `null` when no allowed source gives a weight
   for that week (show no weight then); `size.sources` lists every page behind the size (length and
   weight may come from different pages); `reviewNote` on `Fact`, `FoodComponent`, `size` and
   `BodyQuestion` says why an item still needs the clinical reviewer, present exactly when
   `needsReview` is true.
2. `94917d3` (merged with E, #7): an optional `glance` per journey stop on `StopContent`, the
   short line shown while a journey plays (`docs/DECISIONS.md` L-016).

Tests live next to their code as `*.test.ts(x)`. A workstream's CSS lives in its own directory,
imported by its component, with classes prefixed `.app-`, `.preg-`, `.journey-`, `.gate-`, and uses
only the token variables of `src/design/css.ts` (no hardcoded colours, durations or easings).

## 4. State model

The app has very little state on purpose. Everything below is the complete list. If it is not in
this section, it is either derived (a pure function of what is listed) or transient UI inside one
component; anything else needs the lead's approval through your pull request.

### 4.1 Stored state (the complete inventory)

| State | Lives in | Allowed values | Only writer | Persisted |
| --- | --- | --- | --- | --- |
| `flow` | `useApp` (`core/store.ts`) | `Flow` union (4.3) | A | no |
| camera control | A; where it lives (a field in `useApp`, or derived from the last user gesture and the last guided start) is to be confirmed from A's pull request (`inside-nine/a-shell-2`) | `'guided' \| 'free'` (4.3, L-025) | A | no |
| `tour` (`id, step, playing, speed, epoch`) | `useApp` | the existing tour engine: one active tour or none | the engine actions, called by A (start, exit) and the tour bar; C and D only *build* tours | no |
| `scrubWeek` | `useApp` | `null`, or a week 4 to 40 while the user scrubs or views another week | A (drag); `?week=` at boot | no |
| `today` | `useApp` | ISO date; the clock input of every week derivation | A (boot, page becoming visible, local midnight) | no |
| `quality` | `useApp` | `'high' \| 'low'`, may only go down in a session | A's frame monitor | no |
| `lang` | `useApp` | `'en' \| 'ru'` | A (settings) | `localStorage` |
| `ready` | `useApp` | organ meshes built | B (`Organs.tsx`, once) | no |
| model download (`received, total, error`) | `useModelProgress` (`core/model.ts`) | progress numbers or an error | the loader | no |
| `ProfileData` (`mode, dueDate, dueDateSource, onboarded, paused, region, seen, feedback, updatedAt`); `feedback` is the mute control for sound and vibration | `useProfile` (`shared/profile.ts`) | see `src/shared/types.ts` | A's screens, through the profile actions | IndexedDB |
| `hydrated` | `useProfile` | storage read (or failed) | A's storage | no |
| `GateState` | `useGate` (`src/gate/store.ts`) | `idle`, `dragging(substance)`, `crossing(substance)` | D | no |
| legacy explore state (`labels, systems, selected, hovered, isolated`) | `useApp` | as before | legacy UI and organ picking | no |

### 4.2 Derived, never stored

| Derived value | Pure function of | Where |
| --- | --- | --- |
| scene week | `scrubWeek ?? week(dueDate, today) ?? DEFAULT_WEEK` | `sceneWeek()` in `shared/week.ts`; read through `getSceneWeek()` / `useSceneWeek()` in `shared/selectors.ts` |
| what the body shows (`SceneView`: `{ mode: 'pregnancy', week }` or `{ mode: 'body' }`) | `paused`, scene week | `sceneView()`, `getScene()` / `useScene()`, `getSceneMode()` / `useSceneMode()` in `shared/selectors.ts`; enforced in `partVisual`, `activePreset` and the labels (`scene/visual.ts`, `scene/Labels.tsx`) |
| the user's own week and day | `dueDate`, `today` | `userAge()`, `gestationalAge()` |
| what is on screen | `flow`, `tour.id`, the tour registry | `appView()` / `getAppView()` / `useAppView()` → `AppView` union |
| the chosen food, the question, the journey's week | the active tour (`Journey.foodId`, `questionId`, `week`, encoded in its id) | `TOUR_BY_ID[tour.id]` |
| the current journey stop | `tour.step` and `Journey.stops` | A's journey bar |
| scene preset (framing, ghosting, labels of a screen) | `flow`, scene week | `scenePreset()` in `src/app/presets.ts` (A), applied by `activePreset()` in `scene/visual.ts` |
| organ and pregnancy-part looks | active step, preset or explore rules | `organVisual()`, `partVisual()` in `scene/visual.ts` |
| fetus shape, uterus, placenta, cord, hull size, organ offsets | scene week (and `quality`) | `pregnancyLayout()`, `stageBlend()`, `deformPoint()` (B) |
| flow routes, particle colours, journey steps, ending sentence | food, week, content tables | C's builders (`buildMealJourney`, flow factories) |
| visible content | key week of the scene week, `paused`, `mode` | `weekContent()`, `keyWeekFor()` |
| load status | model download, `ready` | `loadStatus()` / `getLoadStatus()` / `useLoadStatus()` → `LoadStatus` union |
| audio running | the `AudioContext`'s own state | `audioRunning()` in `src/feedback/audio.ts` |
| reduced motion | the OS media query | `prefersReducedMotion()` / `usePrefersReducedMotion()` (F) |

**Caches** are allowed only as memos of a pure function with one writer, and they are listed here:
the tour registry entries for generated journeys (memo of the builders, keyed by an id that encodes
the inputs), named flows (`flow(name)`, week in the name), `fx.deform` (B's deformer for the scene
week), `fx.clock.duration` (the active step's duration, written by the tour runtime), organ bounds
and label anchors (`core/anatomy.ts`, invalidated by B), `useLabelIds` (label ids handed from the
canvas to the DOM), `registryVersion`, and the per-frame effect outputs `fx.waves / tint / pulse /
trackers`. Workstream C adds four single-writer memos in `src/journeys/`, each built once from
frozen inputs: `heartMemo` (`flows.ts`, the hepatic-vein → heart → aorta network), `bifurcationMemo`
(`flows.ts`, where the two aorta-to-iliac centerlines part), the memo of `villusRoads()`
(`JourneyVillus.tsx`, the particle roads through the gut villus), and the set of registered flow
names (`flows.ts`, so each pregnancy flow, whose name encodes all its inputs, is registered once).

**Transient UI** may live inside one component (or a module-level mutable object read in
`useFrame`) and is never shared as app state: drag and pointer positions, hover highlights of DOM
controls, animation progress and smoothing values, open/closed state of a purely visual disclosure,
the particle buffers, and guards such as C's `lastSounded` (`JourneyCue.tsx`: the tour, step and
epoch that last played a stop cue, so a step sounds once even when React mounts it twice; a
module-level string, never read as app state).

### 4.3 Transitions

**`Flow`** is the one app-level flow. Journeys, body questions and the gate are *not* flow states:
they are tours, played by the existing engine on top of the flow, and the user is back in the same
flow state when the tour ends. There is no second machine for journeys.

```
boot: profile hydrated ─ ?explore=1 ──────────────────────────────► explore
                       ├ not onboarded ──► onboarding{plate}
                       └ onboarded ──────► home{none}

onboarding{plate}  ── pick food ──► (tour: meal journey plays on top)
                   ── that tour ends, finished or closed ──► onboarding{week}
onboarding{week}   ── drag released ─► setDueDate(drag), scrubWeek = null ─┐   (stays in onboarding{week};
                   ── valid typed date ─► setDueDate(typed) ───────────────┘    a new drag or date replaces it)
                   ── Continue, once a date is set ─► completeOnboarding ► home{none}
                   ── "I'm not pregnant" ─► setGuest ─► completeOnboarding ► home{none}
home{card}         ── tap baby | plate | body region | "something feels wrong?" ──► home{baby | plate | body(region) | safety}
                   ── close card ──► home{none}
                   ── start journey / question / gate ──► (tour on top; card stays, user returns to it)
home               ── settings ──► settings ── back ──► home{none}
settings           ── delete everything ──► profile reset, storage cleared ──► onboarding{plate}
```

**First run ends on Continue** (A-001, accepted at the review of #11). Releasing the drag, or a
valid typed date, sets the due date at once: it is stored, so a reload keeps the week. The first
run completes only with one Continue tap; until then the screen shows the week, the day and the due
date, and dragging again replaces the date, so a slip of the finger is never final. Closing the app
before Continue replays the first run from the plate (`onboarded` is still false) with the week
already known from the stored due date. "A date is set" is derived (`dueDate !== null` while in
`onboarding{week}`); no state is added.

**Tour layer** (unchanged engine): none → playing(id, step) ⇄ paused; step changes; done when the
last step has played (`isTourDone()`); exit → none. Starting a tour sets `selected` and `isolated`
to none.

**`scrubWeek`**: null → number when a drag starts (onboarding week step, or the 40-week body at
home) → follows the finger → on release in onboarding it becomes the due date and returns to null;
at home it stays (the user is looking at that week) until “back to now” sets null. Guests keep it.
Never persisted.

**Camera control** (owner, `docs/DECISIONS.md` L-025): `guided` → `free` on any user gesture on
the scene (orbit, zoom, pan, tap to focus), at once, even mid-flight; `free` → `guided` on "follow
the guide", or when the user starts a journey or a body question or opens a card. A journey keeps
playing while `free` (the camera stops following its steps). The placenta gate keeps its own
framing and drag; the control does not apply there. The camera pose (position, target, zoom) stays
transient inside the camera controls and is never stored. Where the control itself lives is
confirmed from A's pull request (4.1).

**`today`**: set at boot, when the page becomes visible, and at local midnight. The week therefore
moves on by itself; nothing else stores a week.

**`quality`**: starts `'high'`, or `'low'` from device hints; goes to `'low'` after sustained slow
frames (`FRAME.slowMs`, `src/design/tokens.ts`); never back up within a session.

**Profile**: `hydrate` at boot → `setDueDate` or `setGuest` → `completeOnboarding`; `setPaused`,
`setFeedback`, `markSeen` at any time; `reset` on delete everything.

**Pause** (spec, Risks: “pause or stop” halts all week content, including after a loss). `paused`
is the only stored fact; what the body shows is derived from it (`SceneView`), so nothing has to
be restored on resume.

- `setPaused(true)` → scene mode `body`. The pregnancy itself (`PREGNANCY_ONLY_PART_IDS`: uterus,
  placenta, cord, fetus, uterine arteries) disappears in every view, whatever a step or preset asks
  (`partVisual`); presets lose those parts (`activePreset`) and so do labels. The mother's own
  diaphragm, spine and pelvis stay, at their resting place. Organs return to their places and the
  hull to a non-pregnant woman's outline (B, through `live.ts` and the hull). No pregnancy tour
  starts (A offers none; C's and D's start functions refuse), and one that is playing ends (A).
- `setPaused(false)` → scene mode `pregnancy` at the scene week of that day (it kept moving
  underneath, because it is derived from the due date and `today`).
- Guests and first-run users are never paused (`reset` clears it); the legacy explorer keeps its
  own non-pregnant body through `flow.kind === 'explore'`.

**`GateState`** (D): `idle → dragging(s)` on pick; `dragging → crossing(s)` on a drop on the
villus, `→ idle` on a drop elsewhere; `crossing → dragging(s2)` on the next pick; any → `idle` when
the gate closes.

### 4.4 Overlapping state found in the existing code

| Found | Resolution |
| --- | --- |
| `fx.clock.playing` and `fx.clock.speed` copied `useApp.tour.playing/speed` every frame | **Collapsed now**: readers (`ParticleFlow`, `Motion.tsx`) read the store; the copy is gone. |
| `cam.follow` mirrored the active step's `camera.follow` | **Collapsed now**: `CameraRig` derives it from `activeStep()` each frame. |
| The first foundation (`0c053ed`) stored `useApp.week` next to `useProfile.dueDate`: two sources for one fact (the user's week) | **Collapsed now**: `week` is gone. `dueDate` is the only anchor; the week is derived from it and `today`. Only a deliberate scrub is stored (`scrubWeek`), because that is a different fact (the week the user is looking at), and it is null otherwise. |
| The same foundation encoded one flow three ways: `screen`, a stored `preset`, and the tour state | **Collapsed now**: one `Flow` union is the flow; `preset` is derived from it (`scenePreset(flow, week)`), and the tour state stays the engine's, layered on top (journeys, questions and the gate are tours, not flow states). What is on screen is derived (`appView`). |
| Mode was implied by `tour.id`, `preset`, `isolated` and `selected` together | **Resolved**: step, else preset derived from `flow`, else explore rules, and explore rules apply only in `flow.kind === 'explore'`. |
| Loading split over `useModelProgress` and `useApp.ready` | **Kept** (two different facts, two writers) and **read as one** `LoadStatus` union through `loadStatus()`. A uses only the union. |
| `fx.clock.duration` caches the active step's duration, read by 7 legacy effects | **Kept** as a listed single-writer cache; replacing it with a step-progress helper is a mechanical change across frozen effects, scheduled for the lead at integration. |
| `selected` and `isolated` overlap (isolating also selects) | **Kept**, explore only; removed together with the legacy UI if `?explore` is ever dropped. |
| Legacy materials (`core/materials.ts`, `micro/common.ts`) inline their own fresnel and glow GLSL | **Deferred**: move onto `src/shaders` at integration (B reviews). |

## 5. Shared interfaces

All types are in **`src/shared/types.ts`**; derived reads in **`src/shared/selectors.ts`**. This
section explains them; the files are authoritative.

### 5.1 Stores

`useApp` (`core/store.ts`) gains `flow`, `scrubWeek`, `today`, `quality` and the actions `setFlow`,
`setScrubWeek` (clamps to 4 to 40, or null), `setToday`, `setQuality`. Tours still use `startTour`,
`setStep`, `setPlaying`, `exitTour`. `useProfile` (`shared/profile.ts`) holds `ProfileData` with
implemented actions `hydrate`, `setDueDate`, `setGuest`, `completeOnboarding`, `setPaused`,
`setRegion`, `setFeedback`, `markSeen`, `reset`. A implements `ProfileStorage` (IndexedDB via
`idb-keyval`), hydrates at boot and saves on change; nobody else touches storage.

A **`ScenePreset`** is a tour step without timing or effects (`show`, `hide`, `focus`, `xray`,
`ghost`, `body`, `labels`, `camera`, `pickable`) describing the static look of a flow state. A
derives it in `scenePreset(flow, week)` (pure and memoized: the scene calls it per organ per frame).
Precedence everywhere: active tour step, else preset, else the legacy explore rules (explore only).
Organs are not pickable under a preset unless `pickable: true`, so taps reach A's hotspots.

### 5.2 The week model

`src/shared/week.ts` (implemented and tested): `gestationalAge`, `dueDateFromWeek` (what “drag to
now” stores), `sceneWeekFromDueDate`, `sceneWeek`, `isPlausibleDueDate` (2 weeks overdue to 42
weeks ahead), `keyWeekFor`, `stageBlend`, `trimesterOf`, `KEY_WEEKS = [8, 12, 16, 20, 24, 28, 32,
40]`, `WEEK_MIN = 4`, `WEEK_MAX = 40`, `DEFAULT_WEEK = 20`. Key-week bands: **8** for ≤10,
**12** for (10, 14], **16** for (14, 18], **20** for (18, 22], **24** for (22, 26], **28** for
(26, 30], **32** for (30, 36], **40** for >36; content for a key week must hold across its band.
Dates are local calendar dates; the functions are safe across daylight-saving changes.

### 5.3 Content schema (E writes; A, C, D read)

From **`src/content`**: `FOODS`, `WEEKS`, `weekContent(week)`, `QUESTIONS`, `JOURNEY_STOPS`,
`GATE_FACTS`, `SAFETY`, all `Record`s keyed by the id unions, so a missing entry does not compile.

- **`Fact`** `{ text, sources, needsReview }` is the unit of every claim; `SourceRef` is `{ org:
  'ACOG' | 'NHS' | 'WHO' | 'NIH' | 'other', title, url }`. `needsReview: false` only means “checked
  against the cited page”, not the clinical sign-off the spec requires before launch; `'other'`
  always means `needsReview: true`.
- **Templates:** a fact may contain one token, `{fromFood}`, filled from the food's own phrase
  (“from this yogurt” / “из этого йогурта”) by `fillTemplate` / `fillL10n`, so Russian stays
  grammatical.
- **`Food`**: `name`, `fromFood`, `emoji`, `serving`, `components` (substance, amount, unit,
  source), `journey` (1 to 3 substances shown as particles, most notable first), optional `note`.
- **`WeekContent`**: `baby`, `babyPart`, `size`, `body`, `uses` (substance → part → the sentence
  that ends a meal journey), `fallbackEnding`.
- **`BodyQuestion`**: `region`, `label`, `ask`, 1 to 3 `beats` (sentence + `SceneTargetId`s),
  optional `weeks`, `whenToCall`, sources.
- **`StopContent`**: `title`, `caption`, optional `early` (before week 12), optional `glance`: at
  most 8 words, shown while the journey plays (section 3, L-016).
- **Review notes:** `Fact`, `FoodComponent`, `size` and `BodyQuestion` carry `reviewNote` exactly
  when `needsReview` is true; `size.weightG` may be `null`, and `size.sources` lists every page
  behind the size (section 3).
- **`GateFact`**: `crosses`, `caption`. **`SafetyContent`**: `urgentMessage`, `redFlags`,
  `disclaimer`, sources.

Ids (`src/shared/types.ts`), each a `const` list with its union derived from it: `FOOD_IDS` and
`PLATE_FOODS`; `SUBSTANCE_IDS` (`glucose, aminoAcids, fats, dha, iron, calcium, folate, iodine,
choline, vitaminD, caffeine, alcohol, oxygen`) with one colour, name and absorption route each in
`SUBSTANCE_INFO` (`src/shared/substances.ts`); `TRACKED_NUTRIENTS`; `GATE_SUBSTANCES` with
`GATE_MECHANISM`; `JOURNEY_STOP_IDS` (`mouth` optional, then `stomach, villi, portal, liver, heart,
uterineArtery, placenta, cord, baby`; the list order is the route); `BODY_REGIONS`; `QUESTION_IDS`;
`BABY_PARTS`; `MATERNAL_ORGAN_IDS` (a test keeps it equal to the registry); `PREGNANCY_PART_IDS`
(`uterus, placenta, cord, fetus, uterineArteries, diaphragm, spine, pelvis`); `CUE_IDS`;
`HAPTIC_IDS`.

### 5.4 Pregnancy layout and organ displacement (B provides; C, D, A use)

**`pregnancyLayout(week)`** (`src/pregnancy/layout.ts`) gives the uterus (centre, radii, fundus),
the placenta (centre, inward normal, radius), both uterine arteries as `Path3` from the iliac artery
to the placental bed (`uterineArteryOrigins` says where each leaves its centerline), the cord as a
`Path3` (placenta to umbilicus), and the fetus (centre, drawn length, umbilicus, a point per
`BabyPart`). Pure and deterministic, already in pregnant space (never deform it again). The stub is
rough placeholder geometry; do not tune journeys to it.

**Organ displacement is one smooth field.** `deformPoint(p, week)` and `makeDeformer(week)`
(`src/pregnancy/deform.ts`) move a point of the non-pregnant body to where it sits at that week.
B builds it from per-organ offsets so that near each organ it moves points the way that organ
moves, and zero along the aorta, iliac arteries and venae cavae (they lie behind the uterus and do
not move). Then:

- B moves the organ meshes (`Organs.tsx`) and calls `invalidateOrganBounds()` so framing and labels
  follow.
- B sets `fx.deform = makeDeformer(sceneWeek)` when the week changes. The `flow` effect
  (`spec.deform ?? true`) and the bolus apply it; `ParticleFlow` applies it only with `deform` on
  (default off), so micro scenes and pregnancy-space paths stay put.
- C runs numeric camera targets of reused steps through `deformPoint`.

### 5.5 Flow network ids (C)

Existing named flows, frozen and reusable: `saliva, acid, chyme, bile, pancreatic, duodenalMix,
nutrients, water, bacteria` (`src/tours/flows.ts`), `portal, bileWaste, renalWaste, circulation,
urine, oxygenIn, co2Out` (`src/tours/flowsBlood.ts`). New flows are registered by C with
`registerFlow(name, make)` (never edit `flows.ts`). `flow(name)` caches by name, so week-dependent
flows carry the week:

| Flow id | Route | `deform` |
| --- | --- | --- |
| `preg:uterine@w<W>` | left heart → aorta → iliac → uterine artery → placental bed | `false` (the great vessels do not move) |
| `preg:cord@w<W>` | placenta → umbilical vein → umbilicus → the baby part being built | `false` |
| `preg:lymph` | lacteals → lymph → blood near the heart, for `absorbedVia: 'lymph'` substances | `true` |

Particle kind `i` of a meal journey is `food.journey[i]`, coloured from `SUBSTANCE_INFO`.
Fat-soluble substances (`fats`, `dha`, `vitaminD`) leave the gut through the lymph, so they are not
drawn in the portal and liver stops.

### 5.6 Journeys on the tour engine (C builds, A plays, D adds the gate)

A **`Journey`** is a `Tour` plus `kind` (`meal | question | gate`), `week`, `foodId?`,
`questionId?`, `stops` (where each stop starts) and `ending?`; `isJourney(tour)` tells them apart.

- **Ids:** `meal:<foodId>:w<week>`, `question:<questionId>:w<week>`, `placenta-gate`.
- **Registration:** `registerTour(tour)` (`src/tours/index.ts`); generated tours stay out of the
  legacy list. `unregisterTour(id)`, `isTourDone()`.
- **Meal journey:** 15 to 25 s, pausable at any stop, one sentence per stop from `JOURNEY_STOPS`
  (filled with `fromFood`), ending on the baby with the first `weekContent(week).uses` entry whose
  substance is in `food.journey` (in that order), else `fallbackEnding`; the ending is the last
  step's caption and `Journey.ending`.
- **Body question:** about 15 s, one step per beat of `QUESTIONS[id]`, at the scene week.
- **Placenta gate:** a one-step tour built by D (`micro: 'placenta'`, effect `gate:interactive`).
- **Steps:** reuse tours 1 to 4 by importing their default exports and overriding `duration`,
  `title`, `caption`; hide or x-ray pregnancy parts where they block the view. Micro ids: `wall,
  villi, villus, lobule` (existing), `placenta` (D).
- **Effects** live in each owner's map, spread into `src/tours/effects/index.ts`: `ANATOMY_EFFECTS`
  (`anatomy:*`, B), `JOURNEY_EFFECTS` (`journey:*`, C), `GATE_EFFECTS` (`gate:*`, D). Import only
  `type EffectProps` from `src/tours/effects`; import other effects from their own files (the index
  would be an import cycle). Cross-workstream specs, registered as no-op stubs today:

| Effect | Spec | Owner | Used by |
| --- | --- | --- | --- |
| `gate:villus` | `PlacentaVillusSpec { substances, mag? }`, step has `micro: 'placenta'` | D | C, placenta stop |
| `gate:interactive` | `PlacentaGateSpec` | D | D's gate tour |
| `anatomy:babyFocus` | `BabyFocusSpec { part, substance? }` | B | C, baby stop |
| `anatomy:kick` | `KickSpec { rate? }` | B | C, kicks question |

### 5.7 Labels

Organ labels work as before. Pregnancy and gate labels need a name (`registerLabels`,
`src/micro/labels.ts`) and an anchor (`microAnchors` / `useMicroAnchors`, `src/micro/common.ts`).
B's label ids are the `PregnancyPartId`s; D's start with `gate`. A step or preset shows its
`labels` (tour steps outside micro scenes fall back to `focus`).

### 5.8 Cross-cutting modules

| Module | Exports | Status now | Owner |
| --- | --- | --- | --- |
| `src/design/tokens.ts` | `COLOR`, `TYPE`, `SPACE`, `RADIUS`, `TOUCH_MIN`, `DURATION`, `EASE`, `STAGGER`, `FRAME` | initial values | F |
| `src/design/motion.ts` | `cubicBezier`, `ease.*`, `cssEase`, `damp`, `prefersReducedMotion`, `usePrefersReducedMotion` | implemented, tested | F |
| `src/design/css.ts` | `applyDesignTokens()` (A calls once at boot), `tokenVariables()` | implemented, tested | F |
| `src/feedback/audio.ts` | `unlockAudio()` (A calls on the first gesture), `playCue(id)`, `audioRunning()` | gating implemented; the cue synthesis is a stub | F |
| `src/feedback/haptics.ts` | `haptic(id)`, `HAPTIC_PATTERNS`, `hapticsSupported()` | implemented, no-op on iOS Safari | F |
| `src/feedback/index.ts` | `feedback(cue, vibration?)` | implemented | F |
| `src/shaders/index.ts` | `GLSL_FRESNEL`, `GLSL_WRAP`, `GLSL_NOISE`, `patchMaterial`, `injectShader` | implemented, tested | B |
| `tools/perf.mjs` | `npm run perf -- "<query>@<ms>"`: frame times under CPU throttle | implemented | lead |

These live in the foundation now (interfaces and working basics), so every workstream builds on the
same names from day one. Owners then deepen them inside their own directories.

### 5.9 i18n namespaces

| Namespace | Object, file | Owner |
| --- | --- | --- |
| legacy | `UI`, `src/core/i18n.ts` | frozen |
| app | `APP_UI`, `src/app/i18n.ts` | A |
| anatomy | `ANATOMY_UI`, `src/pregnancy/i18n.ts` | B |
| journey | `JOURNEY_UI`, `src/journeys/i18n.ts` | C |
| gate | `GATE_UI`, `src/gate/i18n.ts` | D |
| substances | `SUBSTANCE_INFO[id].name`, `src/shared/substances.ts` | lead |
| content | `src/content/*` (inline `L10n`) | E |

UI strings only; medical sentences belong to E. F's modules have no user-facing text.

### 5.10 Mounting

```
main.tsx
└─ <AppShell/>                         src/app/AppShell.tsx (A); calls applyDesignTokens(), unlockAudio() on first gesture
   ├─ <Scene/>                         src/scene/Scene.tsx (A), the one Canvas
   │  ├─ <Organs/>                     B: organs with week offsets
   │  ├─ <BodyHull/>                   B: growing hull, follows activePreset().body and step.body
   │  ├─ <PregnancyAnatomy/>           src/pregnancy/PregnancyAnatomy.tsx (B), no props
   │  ├─ <TourRuntime/>                frozen: plays journeys, questions, the gate and their effects
   │  ├─ <Labels/>                     frozen
   │  ├─ <CameraRig/>                  A: tour cameras, preset cameras, home framing
   │  └─ A's hotspots                  baby, body regions, plate
   ├─ A's screens                      by useAppView(): onboarding, home, settings
   ├─ A's journey bar                  for a journey of kind meal or question
   ├─ <PlacentaGateOverlay/>           src/gate/PlacentaGateOverlay.tsx (D), no props, while tour.id === GATE_TOUR_ID
   ├─ <LabelOverlay/>                  A (src/ui), keeps labels clear of A's panels
   └─ legacy <App/>                    only in flow explore (?explore=1)
```

| Export | From | Called by |
| --- | --- | --- |
| `startMealJourney(foodId, week)`, `startBodyQuestion(id, week)` → tour id | `src/journeys` | A |
| `buildMealJourney`, `buildQuestionJourney`, `mealJourneyId`, `questionJourneyId`, `journeyWeek` | `src/journeys` | tests, A |
| `openPlacentaGate()`, `GATE_TOUR_ID`, `buildGateTour(week)`, `placentaVillusAt(week)` | `src/gate` | A; C (placenta stop camera) |
| `PlacentaGateOverlay`; `useGate` | `src/gate/PlacentaGateOverlay`, `src/gate/store` | A; D |
| `pregnancyLayout(week)`; `deformPoint`, `makeDeformer` | `src/pregnancy/layout`, `src/pregnancy/deform` | C, D, A; C |
| `scenePreset(flow, week)` | `src/app/presets` | `scene/visual.ts` |
| `activePreset`, `organVisual`, `partVisual` | `src/scene/visual` | B, A |
| `getSceneWeek`, `useSceneWeek`, `getScene`, `useScene`, `getSceneMode`, `useSceneMode`, `appView`, `useAppView`, `getLoadStatus`, `useLoadStatus`, `userAge` | `src/shared/selectors` | everyone |
| content (`FOODS` … `SAFETY`, `weekContent`) | `src/content` | A, C, D |
| `registerTour`, `unregisterTour`, `isTourDone`, `TOUR_BY_ID` | `src/tours` | C, D, A |
| `registerFlow`, `flow` | `src/tours/flows` | C |
| `invalidateOrganBounds` | `src/core/anatomy` | B |
| `registerLabels`, `microAnchors`, `useMicroAnchors`, `microMat`, `useFadeIn`, `rng` | `src/micro` | B, D |

## 6. Craft bar

“Merely fine” gets redone. Each item is checkable; reviewers check every one.

**Motion**
- Every movement uses a `DURATION` and an `EASE` token; nothing is linear except progress bars and
  continuous loops. UI: `quick` for controls, `base` for cards and panels, `gentle` for scene fades;
  camera flights `scene` (1.2 s) with `inOut`. Items appearing in sequence are staggered by
  `STAGGER`.
- Things enter with `enter`, leave with `exit` and faster than they came (about 70 % of the enter
  time). A drag release settles with `damp`, never snaps.
- No motion longer than 1.5 s that the user cannot skip or interrupt; every journey can be paused at
  any frame.

**Lighting and materials**
- One light rig: warm key (`COLOR.keyLight`), cool rim (`rimLight`), soft warm fill (`fillLight`)
  on the `bg` navy. No pure black, no pure white surfaces.
- Living tissue is soft, slightly translucent and rim-lit (fresnel), never glossy or wet. The baby
  and what it builds glow warm (`baby`); the placenta gate reads cool (`gate`); maternal blood uses
  `bloodRich` / `bloodPoor`. Colour encodes meaning consistently across every scene.
- The fetus is stylised: no skin pores, no detailed face, eyes closed; warm inner glow.

**Typography and layout**
- System font stack (`TYPE.family`), the `TYPE` scale only, tabular figures for weeks and
  counters. Captions on phones at `lead` (17 px). Text never sits on the 3D scene without a panel
  or a scrim that keeps contrast at WCAG AA (4.5 : 1 for body text).
- Touch targets at least `TOUCH_MIN` (44 px). Layout designed at 390 × 844 first, then scaled up;
  safe areas respected (`viewport-fit=cover`, `env(safe-area-inset-*)`).

**States**
- Every screen has a designed loading, empty and error state: first paint under 1 s with the plate
  and a soft gradient while the model streams (never a bare spinner beyond 2 s); guest, paused and
  no-due-date states written and drawn on purpose; offline and storage-failure states calm and
  useful.

**Sound and haptics**
- Silent until the first gesture; one mute control (`feedback`). Cues are short (under 400 ms),
  soft, in one tonal family, peaking below −18 dBFS; never more than one cue per user action.
- Haptics confirm, never alarm: only the `HAPTIC_IDS` patterns.

**Reduced motion and low power**
- With `prefers-reduced-motion`: camera flights become 200 ms crossfades, no auto-playing loops,
  particles slower and fewer; the journey still tells the whole story.
- `quality: 'low'`: DPR 1, particle counts halved, fewer fetus segments, no expensive shader
  passes. Both paths are reviewed like the main path.

**Performance**
- 60 fps at 4× CPU throttle on a 390 × 844 phone viewport: `npm run perf` passes (p95 frame time
  ≤ 18 ms, no frame over 50 ms) on a real GPU (`HEADED=1`) for home, every journey stop type, a
  question and the gate.
- First interactive scene within 3 s on throttled 4G; heavy close-ups load on demand; no per-frame
  allocations; particles instanced.

**Accessibility and copy**
- Every control has an accessible name in both languages; focus is visible; the journey is fully
  usable with a screen reader through its captions.
- Copy: one idea, plain words, calm, no exclamation marks, no blame. Russian is written, not
  translated word for word.

**Review rounds.** After the first build, reviewers (Opus, section 1) go screen by screen and
transition by transition against this bar; rounds continue until they find nothing a world-class
team would fix.

## 7. Workstream briefs

### A. App shell, onboarding, home, storage, PWA

- **Flow:** implement section 4.3 exactly with `setFlow`; derive what to show with `useAppView()`;
  presets in `src/app/presets.ts`.
- **First run** (spec, First run): a softly lit body and a plate of the five `PLATE_FOODS` →
  `startMealJourney(food, getSceneWeek())` → when the tour ends, “Drag to where you are now”: the
  drag drives `setScrubWeek()` live (B grows belly, uterus and baby under the finger, with soft
  detents at the key weeks); on release `setDueDate(dueDateFromWeek(week), 'drag')`. Fallbacks on
  the same screen: a typed date (`isPlausibleDueDate`, calm message otherwise) and “I'm not
  pregnant” (`setGuest()`).
- **Home:** one living scene with three targets: the baby (`weekContent(week).baby`, close-up, real
  size from `size.lengthCm`, against a hand outline once larger than the screen), your body
  (regions → `QUESTIONS` by `region` → `startBodyQuestion`), the plate (12 foods →
  `startMealJourney`). A quiet dot on what is new (`seen`, keys like `week:20`). The gate opens from
  the placenta, for example after a journey or from the baby card. “Something feels wrong?” opens
  `SAFETY`, never a scene.
- **Journey bar** for meal and question journeys: step title and caption, stop markers from
  `journey.stops`, pause, tap a stop to jump, close.
- **Settings:** language, pause or stop week content, sound and vibration (`setFeedback`), export,
  delete everything (storage, the `bf3d-lang` key, `reset()`, back to first run), about
  (disclaimer, sources, BodyParts3D credit).
- **Storage** (`src/app/storage/`): `ProfileStorage` with `idb-keyval` in its own database
  (`createStore('inside-nine', 'kv')`), hydrate before anything personal shows, save on change
  (debounced), run in memory without an error when IndexedDB is missing. A clock module keeps
  `today` current; a frame monitor sets `quality`.
- **PWA:** `vite-plugin-pwa` (checked against Vite 8): manifest, icons, `registerType: 'prompt'`,
  `start_url` and `scope` `./` (the app builds with `base: './'`), precache limit raised above the
  1.6 MB model and the 1.56 MB bundle, nothing third-party cached.
- **Phone scene:** portrait framing (`core/camera.ts`, `CameraRig.tsx` with preset cameras),
  `LabelOverlay` margins for the new panels, tokens instead of the legacy CSS variables.

Done when: first run on 390 × 844 in EN and RU with zero typing reaches the baby in under 30 s;
reload keeps the week; delete everything leaves nothing in IndexedDB or localStorage; installable
PWA; tests cover storage (with `fake-indexeddb`), the flow transitions and presets.

### B. Pregnancy anatomy and shaders

- **Parts:** uterus, placenta, cord, uterine arteries, fetus, plus low-detail diaphragm, spine and
  pelvis (missing from the base model; needed by the breathless and back-pain questions).
- **Fetus:** eight original, procedural, stylised stages with one shared topology, blended by
  `stageBlend()`; stage parameters are a table keyed by `KeyWeek`, so a new key week is new data.
  Below week 8, scale the week-8 stage down. Soft, glowing, calm; never uncanny.
- **Growth and hull:** uterus, placenta and cord by week; the hull grows a belly with its own
  material in `src/pregnancy/`. The hull comes from one adult body that reads as male (shoulders,
  flat chest, male pelvic outline): reshape it, within the stylisation, into a body a pregnant
  user recognises as hers.
- **Displacement:** per-organ offsets by key week as data, blended, and the smooth field of 5.4;
  compose with the heartbeat pulse in `Organs.tsx`.
- **Contract:** `pregnancyLayout`, `deformPoint`, `makeDeformer`; `PregnancyAnatomy` reads
  `getSceneWeek()` and `quality` in `useFrame` (no re-render per week tick; rebuilds throttled while
  scrubbing), follows `partVisual()`, sets `fx.deform`, calls `invalidateOrganBounds()`, registers
  labels; effects `anatomy:babyFocus` and `anatomy:kick`; owns `src/shaders`.
- **Budget:** at most 25 extra draw calls, 20k triangles per fetus stage, no per-frame allocations.

Done when: scrubbing 4 → 40 holds the perf bar; contract tests pass with the real layout;
screenshots at weeks 8, 20, 32 and 40, front and side, in the pull request.

### C. Flows and journeys

- `buildMealJourney(foodId, week)`: the stops of `JOURNEY_STOP_IDS` in 15 to 25 s, built from a
  stop table (one recipe per `JourneyStopId`), reusing tours 1 to 4 for stomach → heart, then
  uterine artery, placenta (D's `gate:villus` at `placentaVillusAt(week)`, `micro: 'placenta'`; the
  gut villus and the placental villus framed alike), cord, baby (`anatomy:babyFocus` on the
  ending's part).
- `buildQuestionJourney(id, week)` from the question's beats and targets.
- The flows of 5.5 via `registerFlow`; colours from `SUBSTANCE_INFO`; behaviour from `absorbedVia`.
- Numeric camera targets through `deformPoint`; captions only from E.
- Budget: at most 1,000 live particles in any step.

Done when: all 12 foods × weeks 8, 24, 40 build and play in tests (steps, stops in range, captions
within the word limit, ending chosen as specified) and in screenshots; all 5 questions at weeks 20
and 36.

### D. Placenta gate

- One placental villus close-up: maternal blood in the space around it, fetal capillaries inside, a
  thin cell layer between; visual kinship with the gut villus (`src/micro/Villus.tsx`, reuse
  `micro/common.ts`).
- `gate:interactive` (D's gate tour): drag one of the six `GATE_SUBSTANCES` from the overlay's tray
  onto the villus; it plays its `GATE_MECHANISM` (spec table) and shows `GATE_FACTS[id].caption`.
  Bloods never mix. Real-time animation (`tourTime: false`).
- `gate:villus`: the same scene without interaction, with the journey's substances crossing.
- `useGate` is the only shared gate state (4.3); the drag position stays transient. Load the scene
  on demand (`React.lazy`; `TourRuntime` sits in a `Suspense`). At most 30 draw calls.

Done when: all six substances drag and replay with touch and mouse, captions in EN and RU, the
journey close-up plays with any substance set, and both hold the perf bar.

### E. Content

- `FOODS` (12), `WEEKS` (8), `QUESTIONS` (5), `JOURNEY_STOPS` (10, with `early` where needed),
  `GATE_FACTS` (6), `SAFETY`, in English and natural Russian; plus the medical facts the
  “Beyond the spec” items need (section 8), as `Fact`s in a table E designs inside `src/content/`.
- Every `Fact` cites ACOG, NHS, WHO or NIH (NIH ODS fact sheets for nutrient amounts per serving;
  MedlinePlus counts as NIH) with the exact https page; `needsReview: true` unless you opened that
  page and it supports the sentence. No invented numbers or claims.
- Lengths: stop captions and question beats ≤ 25 words; `baby`, `body`, `uses`, gate captions
  ≤ 30; title plus sentence ≤ 40.
- Tone per section 1. Regional differences per section 2, each listed in the pull request.
- `src/content/content.test.ts`: allowed orgs, https URLs, both languages, word limits,
  `{fromFood}` as the only token, no `[stub]` left, `'other'` implies `needsReview`, every `uses`
  substance appears in some food's `journey`.

Done when: tests pass, no stub text remains, and the pull request lists every `needsReview` item.

### F. Feel: design tokens, motion, sound, haptics

- Owns the craft language: tune `src/design/tokens.ts` (names fixed), add motion helpers the other
  workstreams ask for, keep `css.ts` the only source of CSS variables.
- **Sound:** replace the `synthesize` stub with procedural cues for every `CueId` (Web Audio, no
  files), one tonal family, gentle envelopes, a soft limiter on the master bus; respect the gating
  contract in `audio.ts`.
- **Haptics:** tune `HAPTIC_PATTERNS` on an Android phone.
- **Craft review kit:** a short checklist per screen type derived from section 6, used by every
  review round.

Done when: every cue, pattern, curve and token is demoable in `src/design/Showcase.tsx` (A mounts
it at `?design=1` in development builds only), A's styles use only tokens, and the design tests
pass.

## 8. Beyond the spec

Candidate bolder pieces. Each serves a principle, adds no state unless stated, and any medical claim
in it comes from E with a source or ships with `needsReview: true`. Every one that is built gets a
decision entry.

| Idea | Serves | Owner | State it adds | Round | Medical claim (E) |
| --- | --- | --- | --- | --- | --- |
| Soft detents with a haptic tick and a cue when the week drag passes a key week | input is the visual | A, F | none (`scrubWeek`) | 1 | none |
| The gut villus and the placental villus framed alike, then morphing into each other | mechanism, the spec's surprise moment | C, D | none | 1 as matched framing, 2 as a morph | both pass nutrients into blood; the bloods never mix |
| Hero shot of the first heartbeat: a single warm pulse of light in the embryo's heart at the start of the 40-week body | show before ask | B, C, F | none (week) | 2 | when cardiac activity begins |
| The baby reacts to sound: a gentle tone from the phone, and a small startle at weeks where hearing responses are documented | mechanism, partner layer seed | B, F | none (transient animation) | 2 | from which week the fetus responds to sound |
| Blood volume rises with the week: maternal particle density follows it | mechanism (harder-working heart) | C | none (week) | 2 | the 40 to 50 % increase in the spec |
| Week card: the baby at this week and one sentence, rendered on the device and shared with the Web Share API, week only | private by default, partner layer seed | A | none | 2 | uses E's week content |
| A calm heartbeat haptic in the baby close-up (Android), slowed and labelled as an illustration, not a measurement | craft | F | none | 2 | none; must not imply monitoring |
| A quiet ambient sound bed in the baby close-up | craft, calm | F | none (`feedback`) | 2 | none |
| Cinematic birth-week finale: 40 weeks retold in 20 seconds, the baby settling head-down | emotional payoff | C, B | none (a tour; `seen` key `finale:40`) | 3 | fetal position near term |
| Night calm: warmer, dimmer light and quieter sound late at night | calm by default | F, B | a time-of-day input next to `today` (decision needed when taken) | 3 | none |

## 9. Phases and sequencing

1. **Round 1, the core loop at the craft bar.** First run, home with its three targets, journeys for
   12 foods, 5 body questions, the gate with 6 substances, the 40-week body at 8 stages, EN and RU,
   on-device storage, installable PWA, plus the round-1 items of section 8. Nothing else starts until
   this loop passes the craft bar.
2. **Round 2, bolder pieces:** the round-2 items of section 8.
3. **Round 3:** the round-3 items, then review rounds until reviewers find nothing to fix.

Every round after the first build works like the first build: one branch and one pull request per
round or per fix group (`inside-nine/<letter>-<topic>`), reviewed and merged by the lead (section 12).

**Deliberately deferred** (spec phases 2 and 3): nutrient dots and the weekly recap, partner link,
20 questions, 40 foods, regional settings, fetal circulation switch, more languages, encrypted
backup, clinic mode, notifications, analytics of any kind.

## 10. Dependencies (added up front, do not change)

| Package | Kind | For |
| --- | --- | --- |
| `idb-keyval` | runtime | A: IndexedDB storage |
| `vite-plugin-pwa` (with `workbox-build`, `workbox-window`) | dev | A: manifest and service worker; its build-time `glob` / `minimatch` carry moderate `npm audit` advisories, nothing ships |
| `vitest` | dev | `npm test` (`vitest.config.ts`, node environment) |
| `happy-dom`, `@testing-library/react`, `@testing-library/dom` | dev | DOM tests: start the file with `// @vitest-environment happy-dom` |
| `fake-indexeddb` | dev | A: storage tests (`import 'fake-indexeddb/auto'`) |
| `playwright` `~1.64.1` | dev | `npm run shoot` and `npm run perf`; pinned to the Chromium build already cached on this machine |

Scripts: `dev`, `build`, `preview`, `test`, `test:watch`, `typecheck`, `shoot`, `perf`.

## 11. What the existing code does that you need to know

- **Units:** 1 scene unit = 10 cm; +Y up, +Z front, +X the body's left. Hull y ≈ −3.96 to 4.93.
  Bladder centre ≈ (0, −3.35, −0.13), rectum ≈ (0, −3.28, −0.55), aortic bifurcation ≈ y −2.27
  (centerlines `aortaToRightIliac`, `aortaToLeftIliac` end there), stomach ≈ (0.43, −0.28, 0.28).
- **Model:** BodyParts3D organs of one adult body, not pregnant; no reproductive organs, no
  diaphragm, spine or pelvis meshes; the hull reads as male.
- **Tours** are found by `import.meta.glob('./data/*.ts')`; generated tours go through
  `registerTour`. `TourRuntime` mounts the step's effects, advances `fx.clock.t`, and stops playing
  at the end of the last step. `fx.waves / tint / pulse / trackers` reset each step; `fx.deform`
  does not.
- **Flows are cached by name**; week-dependent flows need the week in the name.
- **`ParticleFlow`** follows the tour's play state (`tourTime`, default true) and freezes while
  paused; interactive scenes pass `tourTime={false}`. `deform` defaults to false.
- **Micro scenes** are drawn in world space at fixed points (`src/micro/places.ts`); a step with
  `micro` hides organs, hull and (through `partVisual`) the pregnancy parts.
- **Cached bounds:** `organSphere` / `organAnchor` cache per organ; call `invalidateOrganBounds()`
  after moving meshes.
- **Heartbeat:** `Organs.tsx` scales the heart through `mesh.position` and `mesh.scale`.
- **Labels** avoid panels found by the classes `.sidebar`, `.info-panel`, `.tour-bar`
  (`src/ui/LabelOverlay.tsx`), and `CameraRig` shifts the view by those margins: A adapts both.
- **Camera:** `HOME` in `core/camera.ts` is framed for a landscape desktop.
- **Deep links:** `?week=24` (starts scrubbed to that week), `?explore=1`, legacy
  `?tour=<id>&step=<n>&t=<s>&pause=1`, `&lang=ru`, `&labels=0`. `window.__app` is the store in every
  build; A keeps that handle in `main.tsx` and B keeps `Organs.tsx` calling `setReady()`, because
  `tools/shoot.mjs` and `tools/perf.mjs` wait on `__app.getState().ready`.
- **Screenshots:** `npm run shoot -- <outdir> "<query>@<waitMs>"` against `npm run dev`; `PRE` runs
  code first, e.g. `PRE="import('/src/journeys/index.ts').then(m => m.startMealJourney('yogurt', 24))"`;
  phone shots with `W=390 H=844 DPR=2`.
- **Bundle:** one 1.56 MB chunk (445 KB gzip) plus the 1.6 MB model; keep heavy new code lazy.
- **StrictMode** mounts effects twice in development; effects must clean up.
- **Hot state** (`src/core/hot.ts`) restores legacy view state when a hosted copy is republished;
  generated tour ids do not survive a reload, and that is handled.

## 12. Pull requests, merge order and integration

**Branches.** Each workstream works in its own worktree on `inside-nine/<letter>-<name>`:
`inside-nine/a-shell`, `inside-nine/b-anatomy`, `inside-nine/c-journeys`, `inside-nine/d-gate`,
`inside-nine/e-content`, `inside-nine/f-feel`. Start from the tip of the integration branch
`claude/admiring-babbage-9qo6nk`. A worktree created before the current tip fast-forwards first:
`git merge --ff-only claude/admiring-babbage-9qo6nk` (the foundation changed in `2eab2ec..`; see
`docs/DECISIONS.md` L-002 to L-004).

**Hand-over.** Push the branch and open a pull request against the integration branch with the body
of section 13. No file has two owners, so pull requests should not conflict.

**Review and merge (lead).** The lead reviews each pull request against this plan and the craft bar,
asks for changes in the pull request, and merges it with a merge commit (so the atomic commits stay
visible) in this order. Merges are done locally, never with GitHub's merge button (which would set
GitHub as the committer): on the integration branch,
`git -c user.name=Abror -c user.email=58139056+abroroo@users.noreply.github.com merge --no-ff <branch>`,
then the checks below, then a push; GitHub closes the pull request as merged.

1. **E** content (pure data).
2. **F** feel (tokens, motion, sound and haptics that A, B and D consume).
3. **B** anatomy (C and D need the real layout and displacement).
4. **D** gate (C's placenta stop uses it).
5. **C** journeys (consumes E, B, D).
6. **A** shell (consumes everything).

After each merge the lead runs `npm ci && npm test && npm run build` on the integration branch.
When an earlier merge touches what a later workstream reads, that workstream rebases its branch on
the integration branch before its pull request is merged (its own unmerged branch only; the
integration branch is never rewritten). The lead's own plan and foundation changes go straight
onto the integration branch. A pull request from the integration branch into `main` is not part of
this process; the owner decides that separately.

**Status, 2026-12-18: all six first pull requests are merged** (merge commits on the integration
branch):

| Workstream | Merge commits |
| --- | --- |
| E content | `c60eeea` (#1), `bda29ac` (#2), `b89364f` (#4), `5df5362` (#7), `01a9ff1` (#8) |
| F feel | `957104b` (#3) |
| C journeys | `95ee57d` (#5), `6786137` (#9), `3877896` (#12) |
| B anatomy | `8692acf` (#10) |
| D gate | `4a55ced` (#6) |
| A shell | `d56c1f7` (#11) |

**What remains before integration QA**, in this order:

1. Follow-up pull requests: `inside-nine/a-shell-2`, `inside-nine/b-anatomy-2`, a C re-framing
   round, `inside-nine/d-gate-2` (`inside-nine/c-journeys-3`, #12, is merged). Among them they close
   the pause gaps of `docs/DECISIONS.md` L-023, a hard gate before any user testing.
2. The end-to-end pass on 390 × 844 and desktop, in English and Russian (step 3 below).
3. The full screenshot set, once (step 4).
4. `npm run perf` on a real GPU (step 4).
5. The review rounds (step 7), until reviewers find nothing a world-class team would fix.

**Integration (lead), after the merges:**

1. Apply the cross-boundary requests from the pull requests, one atomic commit each; collect
   `docs/decisions/*.md` into the index in `docs/DECISIONS.md`.
2. Collapse the deferred items of 4.4.
3. End to end on 390 × 844 and desktop, EN and RU: first run with zero typing, drag to now, home's
   three targets, 12 journeys at weeks 8, 24 and 40, 5 questions, the gate with 6 substances,
   settings (pause, feedback, export, delete everything), reduced motion, low quality.
4. Screenshot set (`npm run shoot`): the full every-screen set, produced once here rather than in
   each pull request; word count of every screen; `npm run perf` on a real GPU.
5. Privacy: no request leaves the origin, nothing stored outside IndexedDB and the language key,
   delete everything leaves nothing. PWA installable and offline after the first load.
6. The `needsReview` list goes to the owner for clinical review. `README.md` updated.
7. Review rounds (section 6) begin, each as its own pull requests (section 9).

## 13. Pull request body (each workstream and each round)

1. **What changed**, in a few lines, and the commits.
2. **Test and build:** the result of `npm test` and `npm run build`; `gh auth status` showed
   `abroroo` before each push.
3. **Open `needsReview` items** (E lists every one, plus every regional difference; others list
   any content they depend on that is still unreviewed).
4. **Change requests for files you do not own** (`src/shared/`, frozen files, other workstreams),
   each with the reason. Files changed outside your ownership: should be none.
5. **New state:** none, or each piece with owner, values and transitions, for the inventory of 4.1.
6. **Dependencies:** `package.json` unchanged, or the request.
7. **Decisions** logged in `docs/decisions/<letter>.md`.
8. **Known issues** and what is not finished.
9. **Screenshots:** the ones committed (at most about 30, JPEG, a few MB in total; section 1).

The body ends with the line `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
