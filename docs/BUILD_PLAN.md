# Inside Nine — build plan, phase 1 (MVP)

Dec 17, 2026 · lead engineer

This plan splits the MVP of `docs/PRODUCT_SPEC.md` into five workstreams (A to E) that are built in
parallel, in separate git worktrees, and merged in a fixed order. The spec is the source of truth for
*what*; this file is the source of truth for *who owns which file* and *which interfaces connect the
pieces*. If this file and the code in `src/shared/` disagree, the code wins and the lead fixes this
file.

Read in this order: section 1 (rules), section 3 (ownership), section 4 (interfaces), then your own
workstream brief in section 5, then section 7 (what the existing code does that will surprise you).

## 1. Rules for every workstream

**Product rules (spec, Principles). These are acceptance criteria, not advice.**

1. **Show before ask.** First value in under 30 seconds with zero input. No question before the user
   has seen a meal reach the baby.
2. **The input is the visual.** Data is entered by touching the scene: the plate, the body, the
   week drag. No forms and no date pickers, except the one typed due-date fallback the spec allows.
3. **One idea per screen.** At most about 40 words of text on screen at once (title plus caption),
   one tap to go deeper. `MAX_WORDS_PER_SCREEN` and `wordCount()` are in `src/shared/text.ts`; tests
   use them.
4. **Calm tone.** No red alerts or words like “dangerous” for ordinary foods. Real risks (alcohol,
   listeria, raw fish) are stated plainly, once, with the why. Red flags (bleeding, severe pain,
   reduced movements, fever) always show “contact your midwife or doctor now”, never a scene.
5. **Private by default.** No account, no analytics SDK, no tracker, no third-party request of any
   kind. The only network traffic is the app's own static files. User data lives only in IndexedDB on
   the device.
6. **Mechanism, not rules.** Every “eat more” or “avoid” shows the why in the body.
7. **Every medical sentence comes from `src/content/` (workstream E)** with its sources. No other
   workstream writes medical claims; UI strings (buttons, hints, labels) are fine.

**Engineering rules.**

- **Stay inside the files you own (section 3).** If you need a change in a file you do not own, do
  not make it: work around it in your own files and list the request in your report. The lead
  applies it at integration.
- **Do not change `package.json` or `package-lock.json`.** Every dependency the MVP needs was added
  up front (section 6). If you truly need another, say so at the top of your report; the lead adds it
  at integration. Never run `npm install <pkg>` in a worktree.
- **Do not edit `src/shared/`.** It is the contract. Wrong or missing type: report it.
- Every user-facing string is an `L10n` (`{ en, ru }`), rendered with `tr()` from `src/core/types.ts`.
  English and Russian are both required by the type, so a missing translation does not compile.
- `npm test` and `npm run build` must pass in your worktree before you hand over, including the
  contract tests in `src/shared/contract.test.ts`, which check your stub signatures still hold.
- Commits: single-line messages, no mention of AI or code-generation tools, no `Co-Authored-By`.
- Performance target (spec): 60 fps on a three-year-old mid-range Android phone; first scene
  interactive within 3 s on 4G. No per-frame allocations in `useFrame`; particles stay instanced.

## 2. Defaults taken

From the spec's **Assumptions** section:

| Assumption in the spec | What the MVP does |
| --- | --- |
| The pregnant person is the primary user; the partner joins by link | Builds the pregnant-user and guest paths. `'partner'` exists in `ProfileData.mode` but has no UI (phase 2). |
| A weekly learning product with light tracking, not a daily tracker | No meal logging, no nutrient dots, no recap, no reminders (all phase 2). The plate only starts journeys. Content is keyed by week. |
| A full pivot: today's five tours return inside meal journeys and body questions | The Body Flow 3D explorer is not part of the product UI. It stays reachable at `?explore=1` for QA and screenshots. Tours 1 to 4 are reused as journey steps; tour 5 is unused in the MVP. |

Lead defaults where the spec is silent (the owner can overrule any of them; each one is a small,
local change):

| Topic | Default |
| --- | --- |
| Scene week before the user sets theirs (first run, guest) | `DEFAULT_WEEK = 20` |
| Week numbering | “Week N” = N completed weeks (N+0 to N+6); the due date is 40+0 |
| Scene range | weeks 4 to 40 (`WEEK_MIN`, `WEEK_MAX`); later dates show 40 |
| Which content covers a week | nearest key week, ties to the earlier one (bands in section 4.2) |
| The 12 foods | the spec's plate five (eggs, lentils, salmon, yogurt, coffee) plus spinach, beef, oats, milk, orange, broccoli, bread |
| The 5 body questions | heartburn and short of breath (chest), back pain (back), peeing often (bladder), kicks (belly) |
| Guideline numbers that differ by country | use the value ACOG and NHS share (for example 200 mg caffeine), cite both; region setting is phase 2 |
| Analytics | none at all in the MVP (no server to count anything) |
| Notifications | none in the MVP (needs a push server) |
| “Pause or stop” week content (spec, Risks) | included in settings: it is cheap and matters after a pregnancy loss |
| BodyParts3D credit (CC BY-SA 2.1 JP) | kept visible in settings → about; the licence requires it |
| Language preference | stays in `localStorage` (`bf3d-lang`); “delete everything” clears it too |
| Baby at real size | uses the CSS reference pixel (96 per inch); not calibrated per device |
| Early weeks | before week 12, journey stops may use an `early` caption (E decides, with sources), because the placenta's blood supply is still forming |

## 3. Ownership

Each path has exactly one owner. “Lead” files are frozen for the duration of the workstreams.

| Path | Owner |
| --- | --- |
| `src/app/**` (new) | **A** |
| `src/main.tsx`, `src/App.tsx` (legacy explorer, kept for `?explore=1`), `src/styles.css`, `src/ui/**` (legacy UI and `LabelOverlay`), `index.html`, `vite.config.ts`, `public/**` except `public/models/**` | **A** |
| `src/scene/Scene.tsx`, `src/scene/CameraRig.tsx`, `src/core/camera.ts` | **A** |
| `src/pregnancy/**` (new) | **B** |
| `src/scene/Organs.tsx`, `src/scene/BodyHull.tsx` | **B** |
| `src/journeys/**` (new) | **C** |
| `src/gate/**` (new) | **D** |
| `src/content/**` (new) | **E** |
| `src/shared/**`, `docs/BUILD_PLAN.md`, `package.json`, `package-lock.json`, `tsconfig.json`, `vitest.config.ts` | Lead |
| Engine hooks added by the lead, now frozen: `src/core/store.ts`, `src/core/fx.ts`, `src/core/anatomy.ts`, `src/particles/ParticleFlow.tsx`, `src/tours/index.ts`, `src/tours/effects/index.ts`, `src/tours/effects/Flow.tsx`, `src/tours/effects/Bolus.tsx`, `src/micro/labels.ts`, `src/scene/visual.ts`, `src/scene/Labels.tsx` | Lead |
| Everything else: the rest of `src/core/`, `src/systems/`, `src/micro/`, `src/particles/`, `src/tours/` (engine, data, effects), `src/data/`, `public/models/`, `tools/`, `README.md`, `PLAN.md`, `docs/PRODUCT_SPEC.md` | Frozen, read and import only |

Stubs already exist at every path another workstream imports (section 4.8), so each worktree builds
on its own from day one. Replace the stub bodies; keep the exported names and signatures.

Tests live next to the code they test, as `*.test.ts(x)` inside the owner's directories.
CSS for a workstream's DOM lives in its own directory (for example `src/gate/gate.css`, imported by
the component), with class names prefixed `.app-`, `.preg-`, `.journey-`, `.gate-`, and uses the
CSS variables of `src/styles.css` (`--bg`, `--panel`, `--text`, `--muted`, `--accent`, `--accent2`,
`--radius`).

## 4. Shared interfaces

All types are in **`src/shared/types.ts`**. This section explains them; the file is authoritative.

### 4.1 State: two stores

**`useApp`** (`src/core/store.ts`): transient view state, not persisted. Existing fields (language,
tour, selection) are unchanged. New fields:

| Field | Type | Written by | Read by |
| --- | --- | --- | --- |
| `week` | `number`, float, clamped 4 to 40 | A (boot, drag to now, home); `?week=24` deep link | B every frame; A; C (journeys are built for `Math.round(week)`) |
| `screen` | `'onboarding' \| 'home' \| 'settings' \| 'explore'` | A | A; B hides pregnancy parts in `'explore'` |
| `preset` | `ScenePreset \| null` | A | organs (`scene/visual.ts`), labels, B's parts; A's camera rig |

Actions: `setWeek(w)` (clamps), `setScreen(s)`, `setPreset(p)`. Tours (journeys, questions, the gate)
still use `startTour(id)`, `setStep`, `setPlaying`, `exitTour`.

A **`ScenePreset`** is a tour step without timing or effects (`show`, `hide`, `focus`, `xray`,
`ghost`, `body`, `labels`, `camera`, `pickable`). It describes the static look of a screen (home,
onboarding) in the same language as tour steps. Precedence everywhere: active tour step, else
preset, else the legacy explore rules. Organs are not pickable under a preset unless
`pickable: true`, so taps fall through to A's own hotspots.

**`useProfile`** (`src/shared/profile.ts`): the user's data, the only persisted state. Shape
`ProfileData`: `mode` (`pregnant`, `guest`, later `partner`), `dueDate` (ISO `yyyy-mm-dd`, the one
anchor from which the week is derived), `dueDateSource`, `onboarded`, `paused`, `region`, `seen`,
`updatedAt`, plus `schemaVersion: 1`. Actions are implemented: `hydrate`, `setDueDate`, `setGuest`,
`completeOnboarding`, `setPaused`, `setRegion`, `markSeen`, `reset`. Workstream A implements the
`ProfileStorage` interface (IndexedDB via `idb-keyval`), calls `hydrate()` at boot and saves on every
change. Nobody else touches storage.

### 4.2 The week model

Functions in **`src/shared/week.ts`** (implemented and tested):

- `gestationalAge(dueDate, today)` → `{ days, weeks, day }`; `weeks` is the week shown to the user.
- `dueDateFromWeek(week, today)` → ISO date; “drag to now” stores this.
- `sceneWeekFromDueDate(dueDate, today)` → the float week for `useApp.setWeek`.
- `isPlausibleDueDate(dueDate, today)` for the typed fallback (2 weeks overdue to 42 weeks ahead).
- `keyWeekFor(week)` → the key week whose content covers it. Bands: **8** for ≤10, **12** for
  (10, 14], **16** for (14, 18], **20** for (18, 22], **24** for (22, 26], **28** for (26, 30],
  **32** for (30, 36], **40** for >36. Content for a key week must hold across its whole band.
- `stageBlend(week)` → `{ a, b, t }`: the two fetus stages to blend and the mix.
- `KEY_WEEKS = [8, 12, 16, 20, 24, 28, 32, 40]`, `WEEK_MIN = 4`, `WEEK_MAX = 40`,
  `DEFAULT_WEEK = 20`.

Dates are local calendar dates without times; the functions are safe across daylight-saving changes.

### 4.3 Content schema (E writes, A, C and D read)

Import from **`src/content`** (`index.ts`): `FOODS`, `WEEKS`, `weekContent(week)`, `QUESTIONS`,
`JOURNEY_STOPS`, `GATE_FACTS`, `SAFETY`. All are `Record`s keyed by the id unions, so a missing entry
does not compile.

- **`Fact`** `{ text: L10n, sources: SourceRef[], needsReview: boolean }` is the unit of every
  claim. `SourceRef` is `{ org: 'ACOG' | 'NHS' | 'WHO' | 'NIH' | 'other', title, url }`. `needsReview:
  false` means only “checked against the cited page”; it is not the clinical sign-off the spec
  requires before launch. An `'other'` source always means `needsReview: true`.
- **Templates.** A fact's text may contain one token, `{fromFood}`, filled from the food's own
  `fromFood` phrase (“from this yogurt” / “из этого йогурта”) with `fillTemplate` or `fillL10n`
  (`src/shared/text.ts`). Content never inflects food names, so Russian stays grammatical.
- **`Food`**: `id`, `name`, `fromFood`, `emoji`, `serving { grams, label }`, `components`
  (substance, amount, unit `g | mg | mcg`, source, needsReview), `journey` (1 to 3 substances shown as
  particles, most notable first), optional `note` (a calm handling tip).
- **`WeekContent`** per key week: `baby` (what it builds now), `babyPart`, `size { lengthCm,
  weightG, measure, source }`, `body` (one change in the mother), `uses` (substance → baby part →
  the sentence that ends a meal journey), `fallbackEnding`.
- **`BodyQuestion`**: `id`, `region`, `label`, `ask`, `beats` (1 to 3 sentences, each with the
  `SceneTargetId`s the scene points at), optional `weeks`, optional `whenToCall`, sources.
- **`StopContent`** per journey stop: `title`, `caption` (one sentence), optional `early` variant for
  weeks below 12.
- **`GateFact`** per gate substance: `crosses` and the one-sentence `caption`.
- **`SafetyContent`**: `urgentMessage`, `redFlags`, `disclaimer`, sources.

Ids (all in `src/shared/types.ts`):

- `FoodId`: the 12 foods; `PLATE_FOODS`: the first-run five.
- `SubstanceId`: `glucose, aminoAcids, fats, dha, iron, calcium, folate, iodine, choline, vitaminD,
  caffeine, alcohol, oxygen`. One colour and name each in `SUBSTANCE_INFO`
  (`src/shared/substances.ts`), shared by journeys and the gate, plus `absorbedVia`
  (`portal | lymph | lungs`).
- `TRACKED_NUTRIENTS`: the spec's seven (phase 2 dots). `GATE_SUBSTANCES`: the MVP six, with
  `GATE_MECHANISM` from the spec's table.
- `JourneyStopId`: `mouth` (optional opener), `stomach, villi, portal, liver, heart, uterineArtery,
  placenta, cord, baby`.
- `BodyRegion`: `chest, belly, back, bladder`. `QuestionId`: `heartburn, breathless, backPain,
  peeOften, kicks`.
- `BabyPart`: `brain, spinalCord, eyes, heart, lungs, liver, thyroid, bones, muscles, fat, blood`.
- `MaternalOrganId`: the existing organ ids (a test keeps it equal to the registry).
  `PregnancyPartId`: `uterus, placenta, cord, fetus, uterineArteries, diaphragm, spine, pelvis`.
  `SceneTargetId` is either.

### 4.4 Pregnancy layout and organ displacement (B provides; C, D and A use)

**`pregnancyLayout(week): PregnancyLayout`** (`src/pregnancy/layout.ts`) says where the new
structures are at a week: the uterus (centre, radii, fundus), the placenta (centre, inward normal,
radius), both uterine arteries as `Path3` (from the iliac artery to the placental bed, radius = lumen),
`uterineArteryOrigins` (the centerline name and arc-length `u` where each artery leaves it), the cord
as a `Path3` (placenta to fetal umbilicus) and the fetus (centre, drawn length, umbilicus, one point
per `BabyPart`). It is pure and deterministic, so C's particles run exactly inside B's meshes. The
layout is already in pregnant space: never deform it again. The stub returns rough placeholder
geometry so C can start; do not tune journeys to it.

**Organ displacement is one smooth field.** `deformPoint(p, week)` and `makeDeformer(week)`
(`src/pregnancy/deform.ts`) move a point of the non-pregnant body to where it sits at that week. B
builds the field from per-organ offsets so that, near each organ, it moves points the way that organ
moves; then the same field drives everything:

- B moves the organ meshes (in `Organs.tsx`) and calls `invalidateOrganBounds()`
  (`src/core/anatomy.ts`) so camera framing and labels follow.
- B sets `fx.deform = makeDeformer(week)` whenever the week changes (`src/core/fx.ts`; not reset
  between steps). The `flow` effect and the bolus apply it, so particles and food stay inside the
  displaced stomach and gut. `ParticleFlow` applies it only with `deform` on: the `flow` effect turns
  it on by default (`spec.deform ?? true`); micro scenes and pregnancy-space paths leave it off.
- C uses `deformPoint` for numeric camera targets in reused tour steps (organ-id targets already
  follow the meshes).
- The field is zero along the aorta, the iliac arteries and the venae cavae, which lie behind the
  uterus and do not move; C's uterine flow joins the aorta without deforming it.

### 4.5 Flow network ids (C)

Existing named flows (frozen, reusable by name in a `flow` effect): `saliva, acid, chyme, bile,
pancreatic, duodenalMix, nutrients, water, bacteria` (`src/tours/flows.ts`) and `portal, bileWaste,
renalWaste, circulation, urine, oxygenIn, co2Out` (`src/tours/flowsBlood.ts`).

New flows are registered by C with `registerFlow(name, make)`; do not edit `flows.ts`. Because
`flow(name)` caches by name, every week-dependent flow carries the week in its name:

| Flow id | Route | `deform` |
| --- | --- | --- |
| `preg:uterine@w<W>` | left heart → aorta → iliac → uterine artery → placental bed (maternal blood bathing the villi) | `false` (the great vessels do not move, see 4.4) |
| `preg:cord@w<W>` | placenta → umbilical vein in the cord → umbilicus → the baby part being built | `false` |
| `preg:lymph` | lacteals → lymph → blood near the heart, for `absorbedVia: 'lymph'` substances | `true` |

Particle kinds of a meal journey index `food.journey` (kind `i` is `food.journey[i]`), coloured with
`SUBSTANCE_INFO`. Fat-soluble substances (`fats`, `dha`, `vitaminD`) leave the gut through the
lymph, not the portal vein: do not draw them in the portal and liver stops.

### 4.6 Journeys on the tour engine (C builds, A plays, D adds the gate)

A **`Journey`** is a `Tour` plus `kind` (`meal | question | gate`), `week`, `foodId?`,
`questionId?`, `stops` (marker per stop: the tour step where it starts) and `ending?` (the closing
line). `isJourney(tour)` tells them apart.

- **Ids:** `meal:<foodId>:w<week>`, `question:<questionId>:w<week>`, and `placenta-gate`. Builders
  for the first two are `mealJourneyId` and `questionJourneyId`.
- **Registration:** generated tours are added with `registerTour(tour)` (`src/tours/index.ts`); they
  do not appear in the legacy tour list. `unregisterTour(id)` drops one. `isTourDone()` is true when
  the last step has played to its end.
- **Meal journey:** 15 to 25 seconds, pausable at any stop, one sentence per stop from
  `JOURNEY_STOPS` (filled with the food's `fromFood`), ending on the baby with the first entry of
  `weekContent(week).uses` whose substance is in `food.journey` (in `food.journey` order), else
  `fallbackEnding`. The ending is the last step's caption and `Journey.ending`.
- **Body question:** about 15 seconds, one step per beat of `QUESTIONS[id]`, aimed at the beat's
  targets, at the scene week (so displacement shows).
- **Placenta gate:** a one-step tour built by D (`micro: 'placenta'`, effect `gate:interactive`).
- **Step conventions:** reuse steps of tours 1 to 4 by importing their default exports and
  overriding `duration`, `title`, `caption`; add pregnancy parts to `hide` or `xray` where they
  would block the view (they ignore `systems`). Micro ids: `wall, villi, villus, lobule` (existing),
  `placenta` (D).
- **Effects:** each workstream registers its effects in its own map, spread into
  `src/tours/effects/index.ts`: `ANATOMY_EFFECTS` (`src/pregnancy/effects.ts`, types `anatomy:*`),
  `JOURNEY_EFFECTS` (`src/journeys/effects.ts`, `journey:*`), `GATE_EFFECTS` (`src/gate/effects.ts`,
  `gate:*`). Import only `type EffectProps` from `src/tours/effects`; import other effect components
  from their own files, never from the index (that would be an import cycle).
  Cross-workstream effect specs, already registered as no-op stubs:

| Effect | Spec type | Owner | Used by |
| --- | --- | --- | --- |
| `gate:villus` | `PlacentaVillusSpec { substances, mag? }`, step has `micro: 'placenta'` | D | C, placenta stop |
| `gate:interactive` | `PlacentaGateSpec` | D | D's gate tour |
| `anatomy:babyFocus` | `BabyFocusSpec { part, substance? }` | B | C, baby stop |
| `anatomy:kick` | `KickSpec { rate? }` | B | C, kicks question |

### 4.7 Labels

Organ labels work as before. Non-organ labels (pregnancy parts, gate parts) need a name and an
anchor: names through `registerLabels({ id: { name, color } })` (`src/micro/labels.ts`), anchors
through `microAnchors` / `useMicroAnchors` (`src/micro/common.ts`). Label ids: B uses the
`PregnancyPartId`s; D uses ids starting with `gate` (for example `gateMaternalBlood`). A step or
preset shows labels listed in `labels` (else, for tour steps outside micro scenes, `focus`).

### 4.8 i18n namespaces

| Namespace | Object, file | Owner |
| --- | --- | --- |
| legacy | `UI`, `src/core/i18n.ts` | frozen |
| app | `APP_UI`, `src/app/i18n.ts` | A |
| anatomy | `ANATOMY_UI`, `src/pregnancy/i18n.ts` (part names) | B |
| journey | `JOURNEY_UI`, `src/journeys/i18n.ts` | C |
| gate | `GATE_UI`, `src/gate/i18n.ts` | D |
| substances | `SUBSTANCE_INFO[id].name`, `src/shared/substances.ts` | lead |
| content | `src/content/*` (inline `L10n` in the data) | E |

Each object is `satisfies Record<string, L10n>`. UI strings only; medical sentences belong to E.

### 4.9 Mounting: how the shell puts the pieces together

```
main.tsx
└─ <AppShell/>                         src/app/AppShell.tsx (A)
   ├─ <Scene/>                         src/scene/Scene.tsx (A), the one Canvas
   │  ├─ <Organs/>                     B: organs with week offsets
   │  ├─ <BodyHull/>                   B: growing torso hull, honours preset.body and step.body
   │  ├─ <PregnancyAnatomy/>           src/pregnancy/PregnancyAnatomy.tsx (B), no props
   │  ├─ <TourRuntime/>                frozen: plays journeys, questions, the gate, and their effects
   │  ├─ <Labels/>                     frozen
   │  ├─ <CameraRig/>                  A: tour cameras, preset cameras, home framing
   │  └─ A's hotspots                  baby, body regions, plate (A's own meshes)
   ├─ A's screens                      by useApp.screen: onboarding, home, settings
   ├─ A's journey bar                  while isJourney(active tour) and kind !== 'gate'
   ├─ <PlacentaGateOverlay/>           src/gate/PlacentaGateOverlay.tsx (D), no props, while tour.id === GATE_TOUR_ID
   ├─ <LabelOverlay/>                  A (src/ui), keeps labels clear of A's panels
   └─ legacy <App/>                    only when screen === 'explore' (?explore=1)
```

Calls across workstreams (all exist as stubs now):

| Export | From | Called by |
| --- | --- | --- |
| `startMealJourney(foodId, week): string`, `startBodyQuestion(id, week): string` | `src/journeys` | A |
| `buildMealJourney`, `buildQuestionJourney`, `mealJourneyId`, `questionJourneyId`, `journeyWeek` | `src/journeys` | tests, A if needed |
| `openPlacentaGate()`, `GATE_TOUR_ID`, `buildGateTour(week)`, `placentaVillusAt(week)` | `src/gate` | A; C (camera target of the placenta stop) |
| `PlacentaGateOverlay` | `src/gate/PlacentaGateOverlay` | A |
| `pregnancyLayout(week)` | `src/pregnancy/layout` | C, D, A (baby hotspot) |
| `deformPoint(p, week)`, `makeDeformer(week)` | `src/pregnancy/deform` | C; B itself |
| `PregnancyAnatomy` | `src/pregnancy/PregnancyAnatomy` | Scene (already mounted) |
| `FOODS, WEEKS, weekContent, QUESTIONS, JOURNEY_STOPS, GATE_FACTS, SAFETY` | `src/content` | A, C, D |
| `partVisual(id, base, state, step)` | `src/scene/visual` | B |
| `registerTour, unregisterTour, isTourDone, TOUR_BY_ID` | `src/tours` | C, D, A |
| `registerFlow, flow` | `src/tours/flows` | C |
| `invalidateOrganBounds()` | `src/core/anatomy` | B |
| `registerLabels`, `microAnchors`, `useMicroAnchors`, `microMat`, `useFadeIn`, `rng` | `src/micro/labels`, `src/micro/common` | B, D |

## 5. Workstream briefs

### A. App shell, onboarding, home, storage, PWA

Build the mobile-first shell around the existing scene.

- **First run** (spec, First run), no question before step 3: a softly lit body and a plate of the
  five `PLATE_FOODS` (“Pick something you ate today”) → `startMealJourney(food, useApp.week)` at
  `DEFAULT_WEEK` → when `isTourDone()`, “Drag to where you are now”: a drag in the scene scrubs
  `useApp.setWeek()` live (B grows the belly, uterus and baby as the finger moves); on release
  `useProfile.setDueDate(dueDateFromWeek(week), 'drag')`. Fallbacks on the same screen: a typed due
  date (checked with `isPlausibleDueDate`, calm message otherwise) and “I'm not pregnant” (guest:
  `setGuest()`, week stays free to scrub). Then `completeOnboarding()` and home.
- **Home** (spec, Home): one living scene at the user's week with three tap targets: the baby
  (`weekContent(week).baby`, one sentence, close-up; real size from `size.lengthCm`, against a hand
  outline once larger than the screen), your body (regions → `QUESTIONS` by `region` →
  `startBodyQuestion`), the plate (all 12 foods → `startMealJourney`). A quiet dot on what is new
  (`profile.seen`, keys like `week:20`). The placenta gate opens from the placenta, for example after
  a journey or from the baby card (`openPlacentaGate()`). A small, always-reachable “Something feels
  wrong?” shows `SAFETY` (urgent message and red flags), never a scene.
- **Journey bar** for any active `Journey` except the gate: the current step's title and caption,
  stop markers from `journey.stops`, pause, tap a stop to jump (`setStep`), close (`exitTour`).
- **Settings**: EN/RU (`useApp.setLang`), pause or stop week content (`setPaused`), export
  (`ProfileStorage.exportJson`), delete everything (storage, the `bf3d-lang` key, `reset()`, back to
  first run), about: disclaimer, sources, BodyParts3D credit (licence requirement).
- **Storage** in `src/app/storage/`: implement `ProfileStorage` with `idb-keyval` in its own
  database (`createStore('inside-nine', 'kv')`), hydrate at boot before showing anything personal,
  save on change (debounced), handle a missing or failing IndexedDB (private mode) by running in
  memory with no error shown. Set `useApp.setWeek(sceneWeekFromDueDate(dueDate))` at boot unless the
  URL has `?week=`. Week moves on by itself: recompute on app open and on `visibilitychange`.
- **PWA**: `vite-plugin-pwa` in `vite.config.ts` (already installed and checked against Vite 8):
  manifest, icons in `public/`, `registerType: 'prompt'`, `start_url` and `scope` `./` (the app
  builds with `base: './'`), precache the model and bundle (`maximumFileSizeToCacheInBytes` above
  the defaults, the model is 1.6 MB and the bundle 1.56 MB), no runtime caching of anything
  third-party. `index.html`: title, `theme-color`, viewport with `viewport-fit=cover`.
- **Scene for phones**: portrait framing in `core/camera.ts` / `CameraRig.tsx`, preset cameras,
  `LabelOverlay` margins for the new panels, tap targets of at least 44 px, respect
  `prefers-reduced-motion`.
- **Explore**: `?explore=1` sets `screen: 'explore'` and renders the legacy `<App/>`.

Done when: first run completes on a 390×844 viewport in EN and RU with zero typing; reload keeps the
week; delete everything returns to first run with nothing left in IndexedDB or localStorage; the
build produces an installable PWA; tests cover storage (with `fake-indexeddb`) and the onboarding
state machine.

### B. Pregnancy anatomy

Original work only, procedural, soft and glowing, not photoreal.

- **Parts** (`PregnancyPartId`): uterus, placenta, cord, uterine arteries, fetus, plus diaphragm,
  spine and pelvis, which the base model lacks and the body questions need (breathless, back pain).
  Low detail for the last three.
- **Fetus**: eight stylised key stages (`KEY_WEEKS`) with one shared topology, blended with
  `stageBlend(week)` (morph targets or shader blend). No detailed face; calm, simple, warm glow. Below
  week 8, scale the week-8 stage down.
- **Growth**: uterus, placenta and cord by week; the torso hull grows a belly (own hull material in
  `src/pregnancy/`; `BodyHull.tsx` also honours `preset.body`). The hull comes from one adult body
  that reads as male: soften it within the stylisation.
- **Displacement**: per-organ offsets and gentle scaling by key week as data, blended by week, and
  the smooth field of section 4.4 (stomach up, bladder squeezed, intestines up and aside, diaphragm
  up, heart slightly up; zero along the great vessels). Compose with the heartbeat pulse in
  `Organs.tsx`. The contract tests check the layout joins the iliac centerlines and the umbilicus.
- **Contract**: `pregnancyLayout`, `deformPoint`, `makeDeformer`; `PregnancyAnatomy` reads
  `useApp.getState().week` in `useFrame` (no React re-render per week tick; throttle rebuilds while
  scrubbing), follows `partVisual()`, sets `fx.deform`, calls `invalidateOrganBounds()`, registers
  labels and anchors; effects `anatomy:babyFocus` and `anatomy:kick`.
- **Budget**: at most 25 extra draw calls, at most 20k triangles per fetus stage, no allocations per
  frame.

Done when: scrubbing 4 → 40 is smooth on a mid-range phone profile, contract tests pass with the real
layout, and screenshots at weeks 8, 20, 32 and 40 (front and side) are attached to the report.

### C. Flows and journeys

- `buildMealJourney(foodId, week)` → the nine stops (optional mouth opener) in 15 to 25 s, reusing
  tours 1 to 4 for stomach → heart, then new steps for uterine artery, placenta (D's `gate:villus`
  at `placentaVillusAt(week)` with `micro: 'placenta'`; the gut villus and the placental villus should
  read as look-alikes), cord and baby (`anatomy:babyFocus` on the ending's part).
- `buildQuestionJourney(id, week)` from `QUESTIONS` beats.
- New flows of section 4.5 via `registerFlow`, kinds coloured by `SUBSTANCE_INFO`, lymph route for
  fat-soluble substances, `deform` set as in section 4.5.
- Numeric camera targets of reused steps go through `deformPoint`; pregnancy parts hidden or x-rayed
  where they block the view; captions from E only.
- Budget: at most 1,000 live particles in any step.

Done when: all 12 foods × weeks 8, 24, 40 build and play end to end in tests (step count, stops in
range, captions ≤ 40 words with titles, ending chosen as specified) and in screenshots; all 5
questions at weeks 20 and 36.

### D. Placenta gate

- A close-up of one placental villus: maternal blood in the space around it, fetal capillaries
  inside, a thin cell layer between. Visual kinship with the gut villus (`src/micro/Villus.tsx`);
  reuse `micro/common.ts` (`microMat`, `useFadeIn`, `rng`, anchors).
- **Interactive** (`gate:interactive`, in D's gate tour): the overlay's tray holds the six
  `GATE_SUBSTANCES`; dragging one onto the villus plays its `GATE_MECHANISM` (spec table: glucose a
  steady stream through transporters; amino acids and iron pumped uphill, the baby's side ends
  higher; DHA picked out by dedicated transporters; caffeine crosses freely and lingers; alcohol
  crosses freely and the baby's level climbs close to the mother's) and shows
  `GATE_FACTS[id].caption`. Bloods never mix. The gate animates in real time (`tourTime: false`),
  not on the tour clock.
- **Journey close-up** (`gate:villus`): the same scene without interaction, showing the journey's
  substances crossing.
- Pointer bridge between the DOM tray and the 3D villus in a D-local store (`src/gate/store.ts`).
  Load the heavy scene on demand (`React.lazy` inside the effect; `TourRuntime` already sits in a
  `Suspense`). At most 30 draw calls.

Done when: all six substances can be dragged and replayed with touch and mouse, captions in EN and
RU, and the journey close-up plays with any substance set.

### E. Content

- `FOODS` (12), `WEEKS` (8 key weeks), `QUESTIONS` (5), `JOURNEY_STOPS` (10, with `early` variants
  where needed), `GATE_FACTS` (6), `SAFETY`, in English and natural Russian.
- Every `Fact` cites ACOG, NHS, WHO or NIH (NIH ODS fact sheets for nutrient amounts per serving;
  MedlinePlus counts as NIH) with the exact https page. `needsReview: true` unless you opened that
  page and it supports the sentence. No invented numbers or claims; if no allowed source supports
  something, leave it out and say so in the report.
- Lengths: stop captions and question beats ≤ 25 words; `baby`, `body`, `uses` and gate captions
  ≤ 30 words; any title plus its sentence ≤ 40 words.
- Tone: calm, no blame, no “dangerous” for ordinary foods; alcohol stated plainly, once, with the why.
- Where guideline values differ by country, follow section 2 and list each case in the report.
- `src/content/content.test.ts`: allowed orgs, https URLs, both languages non-empty, word limits,
  `{fromFood}` as the only token, no `[stub]` left, `'other'` implies `needsReview`, and every
  `uses` substance appears in some food's `journey`.

Done when: tests pass, no stub text remains, and the report lists every item still marked
`needsReview` for the clinical reviewer.

## 6. Dependencies (added up front, do not change)

| Package | Kind | For |
| --- | --- | --- |
| `idb-keyval` | runtime | A: IndexedDB storage |
| `vite-plugin-pwa` (pulls in `workbox-build`, `workbox-window`) | dev | A: manifest and service worker. Its build-time `glob`/`minimatch` carry moderate `npm audit` advisories; nothing of it ships to users. |
| `vitest` | dev | everyone: `npm test` (`vitest.config.ts`, node environment) |
| `happy-dom`, `@testing-library/react`, `@testing-library/dom` | dev | DOM tests: start the file with `// @vitest-environment happy-dom` |
| `fake-indexeddb` | dev | A: storage tests (`import 'fake-indexeddb/auto'`) |

`tsconfig.json` already includes the `vite-plugin-pwa/client` and `vite-plugin-pwa/react` types.
Scripts: `npm test`, `npm run test:watch`, `npm run build`, `npm run dev`.

## 7. What the existing code does that you need to know

- **Units and axes**: 1 scene unit = 10 cm; +Y up, +Z toward the front, +X the body's left. The
  hull spans y ≈ −3.96 to 4.93. Pelvis landmarks: bladder centre ≈ (0, −3.35, −0.13), rectum ≈
  (0, −3.28, −0.55), aortic bifurcation ≈ y −2.27 (centerlines `aortaToRightIliac` and
  `aortaToLeftIliac` end there). Stomach ≈ (0.43, −0.28, 0.28).
- **The model**: BodyParts3D organs, one adult body, not pregnant. No reproductive organs, no
  diaphragm, spine or pelvis meshes. The torso hull reads as male.
- **Tours are data** found by `import.meta.glob('./data/*.ts')`; generated tours must go through
  `registerTour`. `TourRuntime` mounts a step's effects, advances `fx.clock` and stops (playing =
  false) at the end of the last step. `fx.waves/tint/pulse/trackers` reset every step; `fx.deform`
  does not.
- **Flows are cached by name** (`flow(name)`); week-dependent flows need the week in the name.
- **`ParticleFlow`** follows the tour clock (`tourTime`, default true) and freezes while paused;
  interactive scenes pass `tourTime={false}`. `deform` defaults to false.
- **Micro scenes** are drawn in world space at fixed points (`src/micro/places.ts`); a step with
  `micro` hides the organs and the hull, and B's parts must hide too (`partVisual` does it).
- **Cached bounds**: `organSphere` and `organAnchor` cache per organ; after moving meshes call
  `invalidateOrganBounds()`.
- **Heartbeat**: `Organs.tsx` scales the heart about its centre through `mesh.position` and
  `mesh.scale`; displacement must compose with it.
- **Labels** keep clear of panels found by the class names `.sidebar`, `.info-panel`, `.tour-bar`
  (`src/ui/LabelOverlay.tsx`), and `CameraRig` shifts the view centre by those margins. A adapts
  both to the new panels.
- **Camera**: `HOME` in `core/camera.ts` is framed for a landscape desktop.
- **Deep links**: `?week=24` (new), `?explore=1` (A), legacy `?tour=<id>&step=<n>&t=<s>&pause=1`,
  `&lang=ru`, `&labels=0`. `window.__app` is the store in every build; A keeps that handle in
  `main.tsx`, and B keeps `Organs.tsx` calling `setReady()` once the model is built, because
  `tools/shoot.mjs` waits on `__app.getState().ready`.
- **Screenshots**: `node tools/shoot.mjs <outdir> "<query>@<waitMs>"` needs Playwright
  (`PLAYWRIGHT=/path/to/node_modules/playwright`); `PRE` runs code first, for example
  `PRE="import('/src/journeys/index.ts').then(m => m.startMealJourney('yogurt', 24))"` against
  `npm run dev`. Use 390×844 (`W=390 H=844 DPR=2`) for phone shots.
- **Bundle**: one 1.56 MB chunk (445 KB gzip) plus the 1.6 MB model. Keep new heavy code (the gate)
  lazy.
- **React StrictMode** mounts effects twice in development; effects must clean up.
- **Hot state** (`src/core/hot.ts`) restores legacy view state when a hosted copy is republished;
  generated tour ids do not survive a reload, which is handled (it falls back to no tour).

## 8. Merge order and integration

Each workstream branches from the shared-types commit (`nine/a-shell`, `nine/b-anatomy`,
`nine/c-journeys`, `nine/d-gate`, `nine/e-content`), works in its own worktree and hands over with
`npm test` and `npm run build` green. Because no file has two owners, merges should not conflict;
the order only reduces integration risk:

1. **E (content)**: pure data, nothing depends on others.
2. **B (anatomy)**: C and D need the real layout and displacement.
3. **D (gate)**: C's placenta stop uses `gate:villus` and `placentaVillusAt`.
4. **C (journeys)**: consumes E, B and D.
5. **A (shell)**: consumes everything; last, so it integrates real pieces.

After each merge the lead runs `npm ci && npm test && npm run build`.

**Integration step (lead), after the five merges:**

1. Apply the cross-boundary requests from the reports (shared types, frozen files), one commit each.
2. End-to-end on 390×844 and desktop, EN and RU: first run with zero typing in under 30 s to the
   baby, drag to now, home's three targets, all 12 journeys at weeks 8, 24 and 40, all 5 questions,
   the gate with all 6 substances, settings (pause, export, delete everything).
3. Screenshot set with `tools/shoot.mjs` for review; word-count check of every screen.
4. Privacy check: no request leaves the origin (devtools network log), nothing stored outside
   IndexedDB and the language key, delete everything leaves nothing.
5. Performance: frame time with the CPU and GPU throttled to a mid-range phone; first interactive
   scene on a throttled 4G profile.
6. PWA: installable, works offline after first load.
7. The `needsReview` list goes to the owner for clinical review. Update `README.md`.

## 9. Report format (each workstream)

1. Branch and commit hashes; `npm test` and `npm run build` results.
2. Files changed outside your ownership: should be none. If any, why.
3. `package.json` changes: should be none. Requests for the lead.
4. Contract deviations or requests for `src/shared/` and frozen files.
5. Known issues and what you did not finish.
6. E only: every `needsReview: true` item and every regional difference.
