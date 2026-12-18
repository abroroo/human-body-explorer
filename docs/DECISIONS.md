# Inside Nine — decisions

Why the product and the code are the way they are. One entry per decision that goes beyond the spec
or the build plan: anything added, removed or chosen between real alternatives.

The lead's decisions are below. Each workstream logs its own in `docs/decisions/<letter>.md`
(created with its first entry, owned by that workstream, ids `A-001`, `B-001`, …), so parallel work
never edits the same file. The lead links them here at integration.

## Entry format

```
## L-000 · Short title
- Date: yyyy-mm-dd · Owner: lead | A … F · Status: accepted | proposed | default, awaiting owner | superseded by X-000
- Decision: what we do, in one or two sentences.
- Why: the principle it serves or the problem it removes; for additions beyond the spec, why it
  earns its place.
- State added: none, or the state with its owner (it must also be in BUILD_PLAN.md section 4).
- Alternatives: what else was considered and why not.
- Medical claims: none, or the E facts it relies on.
```

## Index of workstream logs

A `docs/decisions/A.md` · B `docs/decisions/B.md` · C `docs/decisions/C.md` ·
D `docs/decisions/D.md` · E `docs/decisions/E.md` · F `docs/decisions/F.md` (each appears with its
first entry).

## Lead decisions

## L-001 · Journeys, questions and the gate are tours on the existing engine
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: every timed or close-up scene is a `Tour` (a `Journey`), registered with `registerTour`
  and played by the existing `TourRuntime`; there is no second player.
- Why: one machine for progress, pause, steps and camera; the existing tours 1 to 4 drop straight in.
- State added: none (the engine's `tour` state already exists).
- Alternatives: a journey player of its own (duplicates the engine's clock, steps and camera rules).
- Medical claims: none.

## L-002 · One app flow, with tours layered on top
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: the app's only flow is the `Flow` union (`onboarding{plate|week}`, `home{card}`,
  `settings`, `explore`). A tour plays on top of any flow state and the user returns to it. What is
  on screen is derived (`appView`).
- Why: the owner's state rule: one small typed state per flow, no booleans that together mean a mode,
  no parallel machine for journeys.
- State added: `useApp.flow` (A).
- Alternatives: a `screen` string plus a `preset` and flags (my first draft): three facts that could
  disagree.
- Medical claims: none.

## L-003 · Store the minimum, derive the rest
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: the scene week is derived from `scrubWeek`, the due date and `today`; the scene preset
  from the flow and the week; the view and the load status from their sources. `today` is an
  explicit input so every derivation stays pure and testable.
- Why: one source of truth per fact; the week can never drift from the due date.
- State added: `scrubWeek`, `today` (A).
- Alternatives: a stored `week` kept in step with the due date (a mirror); reading the system clock
  inside derivations (impure, untestable).
- Medical claims: none.

## L-004 · Mirrors removed from the existing engine
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: `fx.clock.playing/speed` and `cam.follow` are gone; readers derive them from the store
  and the active step. `fx.clock.duration` stays for now as a listed single-writer cache, to be
  removed at integration.
- Why: no duplicated or mirrored state; both changes were a few lines and behaviour is unchanged
  (checked in the browser).
- State added: none (state removed).
- Alternatives: keep and document them; collapse `duration` now (seven frozen effects to touch;
  deferred).
- Medical claims: none.

## L-005 · Organ displacement is one smooth field
- Date: 2026-12-17 · Owner: lead (contract), B (implementation) · Status: accepted
- Decision: one deformation field per week moves the organ meshes, the particles and the bolus
  together (`fx.deform`, `deformPoint`), zero along the great vessels.
- Why: food and blood must stay inside the stomach and gut as the uterus pushes them aside;
  per-organ offsets alone would leave particles behind.
- State added: none (`fx.deform` is a cache of a pure function of the week).
- Alternatives: rebuilding every path per week (slow, touches frozen flows); journeys at
  non-pregnant positions (the uterus would overlap the gut).
- Medical claims: none (displacement is illustrative, not measured).

## L-006 · A sixth workstream, F (feel); foundations land now
- Date: 2026-12-17 · Owner: lead · Status: accepted (the team lead confirmed F as its own sixth
  workstream)
- Decision: design tokens, motion, sound and haptics become workstream F; shader utilities belong
  to B. Working basics and the names land in the foundation now (`src/design`, `src/feedback`,
  `src/shaders`).
- Why: the flagship bar needs one owner of the craft language; A already carries the shell,
  storage and PWA. Landing names now lets every workstream build on them from day one.
- State added: none.
- Alternatives: everything in A (overloaded); each workstream its own tokens (drift).
- Medical claims: none.

## L-007 · Procedural sound, one feedback preference
- Date: 2026-12-17 · Owner: lead (contract), F (sound) · Status: accepted
- Decision: cues are synthesised with Web Audio, silent until the first user gesture, while hidden,
  or when `feedback` is off; the same preference covers vibration. On by default.
- Why: no audio files to license or download; one control instead of two; the gesture rule means the
  app never makes a sound uninvited.
- State added: `ProfileData.feedback` (persisted). The audio context's own state is not mirrored.
- Alternatives: separate sound and haptics switches (more state, little value); sound off by default
  (owner asked for off-until-gesture, then on).
- Medical claims: none.

## L-008 · Quality tier that only goes down
- Date: 2026-12-17 · Owner: lead (contract), A (frame monitor) · Status: accepted
- Decision: `quality: 'high' | 'low'`, lowered after sustained slow frames, never raised again in a
  session.
- Why: the 60 fps rule on older phones; one-way change avoids flicker between tiers.
- State added: `useApp.quality` (A).
- Alternatives: continuous adaptive resolution (more moving parts, visible pumping).
- Medical claims: none.

## L-009 · Data-driven ids
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: foods, weeks, substances, stops, questions, regions, parts, cues and haptics are `const`
  lists; their unions and `Record`s derive from them. Behaviour comes from tables
  (`SUBSTANCE_INFO`, `GATE_MECHANISM`, stage and stop tables), never from branches on ids.
- Why: adding a food or a key week is data plus content, and the compiler lists every place that
  needs an entry.
- State added: none.
- Alternatives: free strings validated at run time (errors move from compile time to the user).
- Medical claims: `absorbedVia` and `GATE_MECHANISM` restate textbook physiology and the spec's
  table; E's sources may refine them.

## L-010 · The 7 extra foods and the 5 body questions
- Date: 2026-12-17 · Owner: lead · Status: accepted (the owner kept these defaults)
- Decision: spinach, beef, oats, milk, orange, broccoli and bread join the spec's five; questions are
  heartburn, short of breath, back pain, peeing often and kicks.
- Why: together they cover the seven tracked nutrients, glucose and caffeine, and every body region
  the spec names (chest, belly, back, bladder).
- State added: none.
- Alternatives: cheese (raises the listeria story, which belongs in the gate), swelling (needs legs
  the model does not have).
- Medical claims: none until E writes them.

## L-011 · Guideline numbers where countries differ
- Date: 2026-12-17 · Owner: lead · Status: accepted (the owner kept the 200 mg default; launch
  regions remain an open question in the spec)
- Decision: until regions are chosen, use the value ACOG and NHS share (for example 200 mg of
  caffeine a day) and cite both; E lists every such case.
- Why: one honest number, from two of the four allowed sources, and the more cautious one.
- State added: none now; `ProfileData.region` exists for later.
- Alternatives: WHO's values; showing no numbers at all.
- Medical claims: the caffeine limit (E sources it).

## L-012 · No analytics and no notifications in the first build
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: nothing is counted and nothing is pushed.
- Why: privacy is part of the pitch; both need a server the product does not have.
- State added: none.
- Alternatives: anonymous counts (spec allows them later, with a server).
- Medical claims: none.

## L-013 · System fonts only
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: the type uses the platform's system font stack; no font is downloaded.
- Why: no third-party request, nothing extra on 4G, native rendering in both scripts (Latin and
  Cyrillic).
- State added: none.
- Alternatives: a self-hosted display face (a later craft decision for F, if it earns its weight).
- Medical claims: none.

## L-014 · New work lands as atomic commits on top of the first foundation commit
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: the first foundation push (`0c053ed`, one large commit) stays in history; everything
  after it is atomic. No history rewrite.
- Why: the owner's atomic-commit rule applies from now on, but an agent worktree had already
  branched from `0c053ed`; rewriting published history under it would cost more than one large
  commit. The new commits are a fast-forward for that worktree (`git merge --ff-only`).
- State added: none.
- Alternatives: split `0c053ed` and force-push (only safe before anyone branched). Settled by the
  owner's rule: pushed history is never rewritten.
- Medical claims: none.

## L-015 · Hand-over through pull requests into the integration branch
- Date: 2026-12-17 · Owner: lead · Status: accepted (owner's rule)
- Decision: each workstream pushes `inside-nine/<letter>-<name>` and opens a pull request against
  `claude/admiring-babbage-9qo6nk`; the lead reviews and merges with a merge commit in the planned
  order and runs `npm ci && npm test && npm run build` after each merge. Improvement rounds use one
  pull request per round or fix group. The integration branch into `main` is the owner's call.
- Why: every hand-over gets a review against the plan and the craft bar, and merge commits keep the
  atomic commits readable.
- State added: none.
- Alternatives: the lead merging branches directly (no review record).
- Medical claims: none.

## L-016 · Journey pacing: a glance line while playing, the full sentence on pause
- Date: 2026-12-17 · Owner: lead (decision); E writes the glance lines, C passes them through, A
  renders them · Status: default, awaiting owner
- Problem: a meal journey runs about 24 s over about ten stops, so each stop is on screen for about
  2 s, too short to read its 15 to 20 word caption. The spec wants journeys of 15 to 25 s and first
  value in under 30 s.
- Decision: while a journey plays, each stop shows a glanceable line of at most 8 words (the
  optional `glance` on `StopContent`); the full sentence appears when the user pauses or taps the
  stop; the ending stays on screen until the user dismisses it.
- Why: it keeps the journey's timing and the 30-second first value (show before ask), and it is the
  spec's "one tap to go deeper" (one idea per screen).
- State added: none. Whether the full sentence shows is derived from the tour engine's `playing`;
  the ending is the last step, held by the engine's stop at the end of a tour.
- Alternatives: a longer journey (4 to 5 s per stop, enough to read a full sentence, makes it 40 to
  50 s: past the spec's 25 s, and the first-run journey past the 30-second first value); auto-pause
  at each stop (a tap at every stop, and an engine change).
- Medical claims: the glance lines are content from E, sourced like every caption (`Fact`).

## L-017 · Caffeine is a cooler brown-grey
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: caffeine's particle colour in `SUBSTANCE_INFO` changes from orange-brown `#c07a3a` to a
  milky brown-grey `#9c8c80`. A test keeps every pair of the six gate colours at least 35 apart
  (CIE76) and each at least 3:1 against the background.
- Why: in the placenta gate caffeine and iron both glow, and the old brown sat close to iron's
  orange (CIE76 25, the closest pair in the gate; CIEDE2000 12.6), and close to the baby's warm blood
  behind them. The new colour is at least 47 from every other gate colour (CIEDE2000 23.6 from iron),
  clearly apart from the blue cell layer and both bloods, 5.5:1 on the background, and still reads
  as coffee with milk.
- State added: none.
- Alternatives: a darker espresso brown (muddy as a small glowing dot); changing iron instead (iron's
  orange is used in journeys too, and caffeine appears in only one food and the gate).
- Medical claims: none. The legacy portal tour keeps its own caffeine colour (frozen file).

## L-018 · At most about 30 screenshots per pull request
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: a pull request commits at most about 30 screenshots, as JPEG, a few MB in total: the
  ones a reviewer needs to judge that change. The full every-screen set is produced once, at
  integration QA, not per pull request (BUILD_PLAN.md sections 1, 12, 13).
- Why: git history keeps every copy of every image for good, even after a later commit deletes or
  replaces it, so each re-shoot of a full PNG set grows every clone permanently. Reviewers judge a
  change from a focused set; the complete set is only useful once the pieces are integrated.
- State added: none.
- Alternatives: full PNG sets in every pull request (history grows by tens of MB per round);
  screenshots outside git (reviewers lose them next to the change); Git LFS (another service).
- Medical claims: none.

## L-019 · A committer mismatch blocks a merge
- Date: 2026-12-17 · Owner: lead · Status: accepted
- Decision: every commit, merges included, has `Abror <58139056+abroroo@users.noreply.github.com>`
  as both author and committer, checked with `git log --format='%h %an <%ae> | %cn <%ce>'`. A pull
  request with any other committer is not merged until its owner re-commits it with the right
  identity. Merges are made locally with `merge --no-ff` and the same identity, never with GitHub's
  merge button (BUILD_PLAN.md sections 1 and 12).
- Why: the history belongs to the owner's personal account. The author field alone is not enough:
  a rebase or amend without the `-c` flags, a `GIT_COMMITTER_*` variable, or GitHub's merge button
  (which records GitHub as committer) each put another identity into history for good.
- State added: none.
- Alternatives: fixing committers after merging (would rewrite the integration branch, which is
  never rewritten).
- Medical claims: none.

## L-020 · No level bars for iron in the gate until E sources them
- Date: 2026-12-17 · Owner: lead (decision), D (gate), E (fact) · Status: accepted
- Decision: the gate's Mother and Baby level bars are removed for iron (D, pull request #6). Amino
  acids keep theirs ("pumped uphill: the baby's level ends higher than the mother's" is in the
  spec's table), as do caffeine and alcohol ("climbs close to the mother's"). Iron's bars come back
  only when E supplies a sourced fact about fetal versus maternal iron levels, or the clinical
  reviewer confirms one.
- Why: the spec's iron row says "actively taken, with the baby given priority", not that the baby's
  level ends higher; a bar showing that would be an unsourced medical claim. The claim came from
  the lead: the `active` comment in `src/shared/types.ts` gives the amino-acid sentence for amino
  acids and iron together. That comment needs splitting (iron: "actively taken, the baby given
  priority") when the lead next edits the file, after E's change to it is merged.
- State added: none.
- Alternatives: keep the bars for iron, marked `needsReview` (the bars are visual and carry no
  review note; a drawing would teach the unsourced claim anyway).
- Medical claims: fetal versus maternal iron levels (E to source; until then not shown).

## L-021 · While week content is paused, the scene shows the body without the pregnancy
- Date: 2026-12-18 · Owner: lead (contract); A, B, C, D (their parts) · Status: accepted
- Decision: a derived `SceneView` (`{ mode: 'pregnancy', week }` or `{ mode: 'body' }`) comes from
  `ProfileData.paused` and the scene week (`getScene()`, `getSceneMode()`). In body mode the
  pregnancy itself (uterus, placenta, cord, fetus, uterine arteries) is hidden in every view by the
  lead-owned funnels everyone already passes through: `partVisual`, `activePreset` (which also
  hands A the mode as an optional third argument of `scenePreset`) and the labels. The mother's
  diaphragm, spine and pelvis stay. B returns organs and hull to a non-pregnant body; no pregnancy
  tour starts.
- Why: the pause exists for people who need the pregnancy to stop, including after a loss; a
  paused user must never see a pregnant body or a baby. Enforcing it where every consumer already
  looks means a consumer cannot forget it, and deriving it from `paused` adds no stored state and
  nothing to restore on resume.
- State added: none (`SceneView` is derived).
- Alternatives: (a) a scene week of "no pregnancy" while paused: the week is a number every
  renderer clamps to 4 to 40, so a forgotten check would silently draw week 4 instead of failing;
  and a week cannot say "the mother's spine stays". (b) A stored scene flag set by the shell: a
  second source of truth that could disagree with `paused`.
- Medical claims: none.

## L-022 · The red flag "Baby moving less" while week content is paused
- Date: 2026-12-18 · Owner: lead (decision), A (rule) · Status: default, awaiting owner
- Problem: the pause serves two people the app cannot tell apart without asking: someone pregnant
  who wants a break from weekly content, for whom "Baby moving less → contact your midwife or doctor
  now" is a safety message; and someone after a loss, for whom the same line can hurt.
- Default taken: keep the flag while paused. A safety flag is never hidden by a display preference.
  A derives which red flags show from one rule (paused or not), so the owner's choice is a one-line
  change in that rule.
- Options for the owner: (1) keep it (the default); (2) hide it while paused; (3) ask on pausing
  why the user pauses, and decide from the answer. Option 3 adds a question and a stored value,
  against "show before ask" and the state rule (section 4 of the plan), so it is not the default.
- State added: none (the rule is derived from `paused`).
- Alternatives: see the options.
- Medical claims: the red flags and the urgent message are E's sourced `SAFETY` content; this entry
  decides only whether one of them shows.

## L-023 · The pause is a hard gate before any user testing
- Date: 2026-12-18 · Owner: lead · Status: accepted
- Decision: no user testing, with pregnant users or anyone else, starts until the pause is complete:
  a paused profile shows no pregnancy anywhere, in any view, and starts no pregnancy scene.
  Remaining gaps and their owners:
  - A: while paused, offer no body questions (every question scene shows the uterus) and frame the
    scene for a body without the pregnancy (no baby close-up camera; `scenePreset`'s `mode`).
  - B: the hull's belly and the organ displacement follow `getScene()`, so a paused body is a
    non-pregnant woman's body with the organs at rest (today they still follow the scene week).
  - C: done in pull request #12 (no journey starts while paused).
  - D: `openPlacentaGate()` refuses to open while paused.
- Why: the pause exists for people who need the pregnancy to stop, including after a loss (spec,
  Risks); a gap here would hurt exactly the users the feature is for, and testing would expose them
  to it.
- State added: none.
- Alternatives: test with the gaps listed as known issues (rejected: the harm happens during the
  test itself).
- Medical claims: none.

## L-024 · Meal-journey glance lines at a few key stops, each with its full reading time
- Date: 2026-12-18 · Owner: lead (decision), C (implementation) · Status: default, awaiting owner
- Problem: measured on the merged code, the fixed 24 s meal journey squeezes every step, so an
  8-word glance line (L-016) is on screen for 1.6 to 2.4 s, against the 3 s or more it needs to be
  read.
- Default taken: show a glance at about five key stops, chosen by data (a flag in the stop table,
  not a branch on a stop id), and the stop's title alone everywhere else; each glance that is shown
  gets its full reading time inside the 24 s, taken from the stops that show only a title.
- Why: it keeps the spec's 15 to 25 s journey and the first value under 30 s, and every line that
  appears can actually be read; the full sentence is still one tap away (pause), as in L-016.
- Options for the owner: (1) let meal journeys run about 35 s (breaks the spec's 15 to 25 s and
  the 30-second first value); (2) the default; (3) accept that playing is only a glance and
  pausing is where reading happens (every glance shown, most too briefly to read).
- State added: none (which stops show a glance is data; the timing is derived from it).
- Alternatives: see the options.
- Medical claims: none (the glance lines are E's sourced content; this entry decides only where
  and how long they show).

## L-025 · The body can always be explored freely; the guide proposes, the user's hands win
- Date: 2026-12-18 · Owner: owner (decision), A (implementation, `inside-nine/a-shell-2`) ·
  Status: accepted (owner)
- Decision: every 3D screen has a free orbit, zoom and pan camera, and a tap on a part focuses on
  it. Guided framing (presets and tour steps) is an offer, never enforced. One explicit state, the
  camera control, is `guided` or `free`:
  - a user gesture on the scene (orbit, zoom, pan, tap to focus) → `free`, at once, mid-flight
    included;
  - "follow the guide" (a quiet control shown only while `free`), or the user starting a journey,
    a body question or opening a card → `guided`.
- What it does not change: journeys keep playing while the user looks around (the camera simply
  stops following the step); the placenta gate keeps its own framing and drag (the control does not
  apply there); the camera pose itself stays transient.
- Why: the owner tried the merged app and wants to look at the body from every side and focus by
  himself, "not only through the animation". It also serves "the body is the menu" and "the input
  is the visual".
- State added: camera control `guided | free` (A, not persisted; BUILD_PLAN.md section 4).
- Open design points (A, with F for feel): gesture conflicts with the week ruler and the hotspots
  (which touch wins, and the drag threshold); limits (zoom range, how far the user can pan away,
  keeping the body findable); reduced motion (no eased fly-back when returning to the guide).
- Medical claims: none.

## L-026 · Before the placenta takes over, the picture shows the forming placenta, not the villus
- Date: 2026-12-18 · Owner: lead (decision); C (placenta stop), A (gate entry) · Status: default,
  awaiting owner
- Decision: before E's `EARLY_PLACENTA_WEEK` (12, in `src/content/lookup.ts`), a meal journey's
  placenta stop frames the forming placenta and the sac (B's early structures), not the mature
  placental villus close-up; and the placenta gate is offered only from that week on. The threshold
  is E's constant, read as data, never a literal in C or A.
- Why: accuracy. Before week 12 E's early captions say the placenta's blood supply is still being
  set up; a mature villus with maternal blood flowing around it would contradict the sentence on the
  same screen.
- State added: none (derived from the scene week and E's constant).
- Alternatives: show the mature villus at every week with the early caption (the picture would teach
  what the caption denies); hide the placenta stop before week 12 (the meal would reach the baby
  with no step in between).
- Medical claims: when the placenta's maternal circulation is established (E's sourced early
  captions).

## L-027 · Further work on the baby's limbs, hands, feet and face waits for the persona reviews
- Date: 2026-12-18 · Owner: lead (decision), B (fetus) · Status: accepted (reviewer's advice)
- Decision: no further iterations on the fetus's limbs, hands, feet or face until the persona
  reviews have looked at the baby at the eight key weeks.
- Why: the stages meet the plan's contract (original, stylised, soft, eight stages blended by week);
  what remains is taste, and taste should be set by the people the product is for, not tuned blind.
  The spec names an uncanny or upsetting fetus as a risk to test early with users.
- State added: none.
- Alternatives: keep refining now (effort that the reviews may reverse).
- Medical claims: none.

## L-028 · Reviews and the QA pass move to one final review
- Date: 2026-12-18 · Owner: owner (decision), lead (process) · Status: accepted (owner)
- Decision: for cost, the per-pull-request reviews and the integration QA pass (BUILD_PLAN.md
  sections 6 and 12) are deferred to a single final review. Until then the lead merges a pull
  request on a green `npm test` and `npm run build` plus the identity check (author and committer
  both Abror, pushed as `abroroo`).
- Why: the owner's call: finish faster with far fewer tokens.
- State added: none.
- Alternatives: keep a review per pull request and the full QA pass before the final review (the
  plan as written).
- Medical claims: none. The open `needsReview` items still go to the clinical reviewer before launch.

