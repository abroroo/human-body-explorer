# Craft review kit

A short checklist per screen type, derived from the craft bar (`docs/BUILD_PLAN.md` section 6).
Reviewers go screen by screen at 390 × 844, in English and Russian, then once with
`prefers-reduced-motion: reduce` and once with `quality: 'low'`. The values live in
`src/design/tokens.ts`; see them live in the showcase (`?design=1`, or
`/docs/design-specimen.html` on the dev server).

## Every screen

- [ ] Colours, durations and easings come from tokens only (`var(--color-*)`, `--dur-*`,
      `--ease-*`; `COLOR`, `DURATION`, `ease` in code). No raw hex, no `ease-in-out`, no `0.3s`.
- [ ] Text sits on `bg`, `bgRaised`, `panel` or `scrim`, never straight on the scene. Text colours
      are the text roles of `COLOR` (others fail AA on some surface).
- [ ] Type is one of the five `TYPE` steps (`font: var(--type-lead)`); captions on phones are
      `lead`; weeks and counters use `font-variant-numeric: var(--type-numeric)`.
- [ ] Copy goes through `typeset(tr(text, lang), lang)`: no Russian line ends on в, с, и, к, на.
      No automatic hyphenation. The longest Russian string still fits; `display` only for numbers
      and one-word headings.
- [ ] At most about 40 words; one idea; plain, calm words; no exclamation marks.
- [ ] Touch targets at least `TOUCH_MIN` (44 px); visible focus ring (`--color-focus`, 2 px offset);
      every control named in both languages.
- [ ] Safe areas respected (`env(safe-area-inset-*)`); side margins `--layout-gutter`.
- [ ] Layering uses `--layer-*`; nothing from another workstream covers it by accident.

## Motion

- [ ] Entering: `enter` curve, `base` for cards and panels, `quick` for controls. Leaving: `exit`
      curve at `--dur-*-exit` (70 %). Sequences staggered with `staggerDelay()`.
- [ ] Camera flights `scene` with `inOut`; under reduced motion a `crossfade` instead
      (`motionDuration()`), never a cut.
- [ ] Travel distances multiplied by `var(--motion-scale)` (0 under reduced motion); no
      auto-playing loop under reduced motion.
- [ ] Drags follow with `damp(…, DAMPING.follow, dt)` and settle with `DAMPING.settle`; nothing
      snaps.
- [ ] Nothing longer than 1.5 s that cannot be skipped or paused.

## Sound and haptics

- [ ] One `feedback(cue, vibration?)` per user action, never two; nothing before the first gesture
      (`unlockAudio()` in the shell), nothing with `feedback` off.
- [ ] Usual pairings: pick + select, detent + detent, arrive + success; tap, open, close usually
      without vibration. Journey stops pass `progress` so the stop cue climbs towards the baby.
- [ ] Anything that stands for a fact about the baby (the heartbeat) passes its week or relies on
      the scene week; the gate comes from `SCENE_FACTS`, never a number in the screen's code.
- [ ] The heartbeat is labelled as an illustration on screen and is never paired with a number.

## By screen type

**First run: plate.** The plate and a soft gradient paint in under 1 s; foods enter staggered; a
pick gives `pick` + `select`; no question before a meal has reached the baby.

**Journey (meal, question).** Caption on a `panel` at `lead`; stop markers named; pause stops
every motion at once; stop cue with `progress`, `arrive` + `success` once at the end; reduced
motion keeps the whole story with fades.

**Drag to now (week).** The week number in `display` with tabular figures; detents from
`detentWeek()` with one `detent` tick per key week (`detentTicker()`); release settles on
`detentRest()` with `DAMPING.settle`; the typed-date fallback and "I'm not pregnant" are 44 px
targets.

**Home.** Three targets, each obviously tappable; the "new" dot is `accent` with an `accentSoft`
halo, breathing on `DURATION.breath` only without reduced motion; cards enter with `enter`/`base`.

**Placenta gate.** Cool `gate` scene colour, `gateSoft` for gate text; `cross` and `bounce` cues
(bounce is friendly, never an error sound); drag follows the finger with `DAMPING.follow`.

**Safety ("something feels wrong?").** `urgent` text on `urgentSoft` over a raised surface, the
only warm red in the UI; no scene, no animation beyond a fade, no sound.

**Settings.** Rows on `bgRaised`, `line` dividers, the sound and vibration switch drives
`feedback` only; delete everything confirms calmly.

**Loading, empty, error.** First paint under 1 s with the plate and the `bg` → `bgDeep` gradient;
no bare spinner beyond 2 s; offline and storage failures are calm sentences, not alerts.

## Low quality

- [ ] With `data-quality='low'` on the shell root: panels lose their blur and turn more opaque
      (automatic through the variables); DPR 1 and particle counts × `LOW_QUALITY.particleCount`.
