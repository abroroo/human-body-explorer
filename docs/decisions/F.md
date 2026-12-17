# Workstream F (feel): decisions

## F-001 · A palette chosen for contrast on the worst backdrop, with meaning kept apart
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: the text colours (`text`, `textMuted`, `accent`, `accentCool`, `urgent`, `babySoft`,
  `gateSoft`) are checked against `bg`, `bgRaised`, `panel`, `panelOpaque` and `scrim`, with the
  translucent surfaces composited over pure white, a brighter backdrop than the scene shows; every
  pair passes WCAG AA (4.5 : 1) in `tokens.test.ts`. Changed: `accent` #ff9a7a → #ffaa80 (apricot),
  `urgent` #ff6b5e → #ff786b, `textMuted` #9aa8bd → #a3b0c4, `panel` rgba(20, 29, 44, 0.86) →
  rgba(15, 23, 38, 0.9) with a toned backdrop (F-012),
  `bgRaised` #172033 → #1e2a40 (1.105 → 1.25 : 1 against `bg`, so sheets separate by colour). Added:
  `bgDeep`, `panelOpaque`, `scrim`, `lineStrong`, `fill`, `fillStrong`, `accentSoft`, `onAccent`,
  `focus`, `urgentSoft`, plus `ELEVATION`, `BLUR`, `LAYER`, `LAYOUT`.
- Why: the old accent and urgent were two corals 10° of hue apart, so the red-flag message could
  read like a primary button; now 15° apart and the accent is lighter and warmer (a test keeps
  them apart). The old muted text and urgent dropped to 4.5 and 3.9 : 1 on a panel over a bright
  backdrop. `gate` (#2b6fd6) stays the spec's colour for the scene and fills but is 3.7 : 1 on
  `bg`, so text uses `gateSoft`; the same for `baby` and `babySoft` on panels.
- State added: none.
- Alternatives: a light theme (the 3D scene and late-night use want the dark navy); keeping the
  old accent and relying on the panel (fails the worst case).
- Medical claims: none.

## F-002 · Apple's default type scale, system fonts with Cyrillic, typeset Russian
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: the five `TYPE` steps stay at 13, 15, 17, 22, 34 px (Apple's footnote, subheadline,
  body, title 2, large title) with line heights that land on whole pixels (18, 22, 24, 28, 40) and
  a little negative tracking only at title and display sizes. The stack names faces that all carry
  Cyrillic: SF Pro (`-apple-system`, `BlinkMacSystemFont`), Segoe UI Variable and Segoe UI, Roboto,
  Noto Sans, Helvetica Neue, Arial. No font file is shipped or downloaded, so no licence applies.
  No automatic hyphenation in UI copy; `typeset()` binds Russian one- and two-letter words and
  numbers to the next word with non-breaking spaces.
- Why: legibility at phone sizes in both scripts; Cyrillic runs longer and has more descenders, so
  `display` is kept for numbers and one-word headings (a long Russian word at 34 px does not fit
  350 px). Hyphenated captions read like a book; a line that ends on "в" reads as careless.
- State added: none.
- Alternatives: a self-hosted variable font (Inter has good Cyrillic, SIL OFL) for one look on
  every platform: about 300 KB more on 4G for little gain over SF and Roboto; L-013 stands.
- Medical claims: none.

## F-003 · Calm curves, measured
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: `standard` [0.28, 0.12, 0.12, 1], `enter` [0.22, 0.4, 0.25, 1], `exit` [0.3, 0, 1, 1]
  (kept), `inOut` [0.4, 0.05, 0.3, 1], new `breathe` [0.37, 0, 0.63, 1]. Durations: `base`
  0.32 → 0.36 s; new `crossfade` 0.2 s and `breath` 4.8 s; `STAGGER` 0.04 → 0.05 s capped at
  `STAGGER_MAX` 0.3 s; `EXIT_RATIO` 0.7; `DAMPING` rates for `damp()`. Helpers: `tween`,
  `progress`, `exitDuration`, `motionDuration`, `staggerDelay`; `--motion-scale` in CSS.
- Why: measured against linear motion, the old `enter` [0, 0, 0, 1] jumped to 36× speed in its
  first frame (a pop), `standard` peaked at 4×, and `inOut` (cubic) idled for the first quarter of a
  1.2 s camera flight, then rushed. The new curves start at most at 2× speed, peak at most at 3×,
  never overshoot and land softly; tests hold them to that.
- State added: none (reduced motion is read from the OS each time).
- Alternatives: springs (overshoot reads playful, not calm; harder to keep exits shorter).
- Medical claims: none.

## F-004 · Soft week detents (section 8, round 1, with A)
- Date: 2026-12-17 · Owner: F (helpers), A (the drag) · Status: accepted
- Decision: `detentWeek(raw)` slows the shown week to a quarter of the finger's speed at a key week
  and eases back to the finger within 0.6 weeks (a cubic Hermite: continuous, never backwards);
  `detentRest(raw)` is where a release settles; `detentTicker(start)` gives one tick per key week
  entered or skipped, never on touch-down, and not again until the finger moves 0.9 weeks away.
- Why: "the input is the visual": the key weeks are felt and heard under the finger without a
  label. The re-arm distance keeps a resting, jittering finger quiet.
- State added: none in the app; the ticker holds the last ticked week for one drag (transient).
- Alternatives: snapping to key weeks (the craft bar forbids snaps); ticking at every week (36
  ticks per drag is noise).
- Medical claims: none (key weeks come from `KEY_WEEKS`).

## F-005 · A synthesised sound set in one tonal family, under a hard ceiling
- Date: 2026-12-17 · Owner: F · Status: accepted (not yet listened to by a person)
- Decision: ten cues as data (`src/feedback/cues.ts`), every pitch a step of F major pentatonic in
  175 to 590 Hz, one "felt mallet" timbre (a sine with quiet harmonics, low-passed), a low thud for
  the heartbeat and a band-passed breath for `open`, `close` and `cross`. Attacks 3 to 25 ms,
  exponential tails, every cue silent within 400 ms; designed peaks at or below -20 dBFS (measured
  in Chromium: -20.7 to -30.2 dBFS). Master bus: high-pass 45 Hz, low-pass 5.2 kHz, then a
  waveshaper soft limiter (linear below -22 dBFS, never above -18.5 dBFS). One cue per user action:
  a second cue within 80 ms is dropped unless it matters more; at most four sound at once.
- Why: calm for anxious parents: nothing sharp, nothing that repeats like a beep, no rising
  alarm-like call, nothing that could pass for a monitor. A `DynamicsCompressorNode` was not used
  because its automatic make-up gain would raise quiet cues instead of capping loud ones.
- State added: none in the app; the engine keeps its context, the last cue and end times (engine
  internals, listed in `audio.ts`).
- Alternatives: recorded samples (files to license and download); a compressor limiter (see above).
- Medical claims: none.

## F-006 · Cues never interrupt the user's own audio
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: on iOS (Safari 16.4+) the audio session is set to `ambient`: cues mix with music or a
  podcast and obey the silent switch. The context is suspended while the page is hidden and resumed
  by the next gesture after an interruption (a call), so the shell's single `unlockAudio()` call
  keeps working.
- Why: a pregnancy guide must never pause someone's podcast for a click, nor sound in a phone set
  to silent.
- State added: none.
- Alternatives: the default session (pauses other audio on iOS).
- Medical claims: none.

## F-007 · Haptics: short ticks, only after the user has touched the page
- Date: 2026-12-17 · Owner: F · Status: accepted (not yet tuned on a phone)
- Decision: single pulses of 7 to 16 ms, at most two per pattern and 150 ms in all; no call before
  `navigator.userActivation.hasBeenActive` (Chrome blocks it and logs a warning); a no-op where
  `navigator.vibrate` is missing (iOS Safari).
- Why: the Web API cannot set strength, and Android drives the motor at its default, so restraint
  has to come from timing. Below about 10 ms some older motors do not move at all, which is
  acceptable for the lightest tick (`detent`, 7 ms).
- State added: none in the app; the last run of each paced pattern is kept (transient).
- Alternatives: the iOS 18 `<input switch>` trick for haptics on iPhone (undocumented, fragile).
- Medical claims: none.

## F-008 · The heartbeat waits for its sourced week and stays an illustration
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: the `heartbeat` cue and vibration play only once `sceneFactAt('heartbeatStarts', week)`
  holds (the week from E's `SCENE_FACTS`, never a number in F's code; the scene week by default; a
  missing week or fact means silence), and never twice within 1.5 s. Adding another gated cue is an
  entry in `CUE_FACT` or `HAPTIC_FACT` (`src/feedback/gates.ts`).
- Why: medical accuracy and calm: no heartbeat before the content says there is one, and a beat
  that can never run at a real heart's pace cannot be read as monitoring.
- State added: none.
- Alternatives: leaving the gate to each caller (easy to forget; the week would be repeated).
- Medical claims: `SCENE_FACTS.heartbeatStarts` (E, MedlinePlus and NHS).

## F-009 · The showcase, and a specimen page of its own
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: `src/design/Showcase.tsx` shows every token, curve, cue (with offline measurements),
  pattern and the detent drag, in both languages, and previews the low-quality path. The shell
  mounts it at `?design=1` in development (A); until then `docs/design-specimen.html` mounts it on
  the dev server, and `docs/design-specimen.shoot.mjs` takes the phone screenshots in
  `docs/screens/f-feel/`.
- Why: reviewers check the craft bar against the real values, and F could not edit the shell.
- State added: none (transient UI only).
- Alternatives: a Storybook (a new dependency).
- Medical claims: none.

## F-010 · Environment-dependent styling through one stylesheet
- Date: 2026-12-17 · Owner: F · Status: proposed (A sets `data-quality` on its root)
- Decision: `applyDesignTokens()` also adds one stylesheet: `--motion-scale` (1, or 0 under
  `prefers-reduced-motion`) and, under any element with `data-quality='low'`, no panel blur and a
  more opaque panel. The shell renders `data-quality={quality}` on its root.
- Why: a media query cannot override an inline variable on `:root`, and the blur behind panels is
  one of the most expensive things a low-end phone does over WebGL.
- State added: none (`quality` is A's; the attribute only renders it).
- Alternatives: a JS listener mirroring the media query into a variable (a mirror).
- Medical claims: none.

## F-011 · Silent until the profile has been read
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: `playCue` and `haptic` stay silent until `useProfile().hydrated`, then follow `feedback`
  (`feedbackOn()` in `src/feedback/gates.ts`).
- Why: before the IndexedDB read the profile holds only its default, feedback on; a tap in that
  moment could make a sound for someone who had turned sound off.
- State added: none (reads `hydrated`, which A's storage sets).
- Alternatives: defaulting `feedback` to off until hydrated (a change to the lead's profile).
- Medical claims: none.

## F-012 · The panel keeps its navy over a bright, warm scene
- Date: 2026-12-17 · Owner: F · Status: accepted
- Decision: panels use `backdrop-filter: var(--backdrop-panel)`: an 18 px blur plus
  `saturate(40%) brightness(60%)` of what is behind (`BACKDROP` in tokens.ts), and the panel colour
  is a deeper navy at 0.9 alpha, rgba(15, 23, 38, 0.9). On the low-quality path the backdrop filter
  is `none` and the panel turns 0.97 opaque.
- Why: with only a blur, the 0.88 navy panel over warm lit tissue mixed into a grey-brown (sampled
  at hue 253°, saturation 0.09 in the specimen); with the toned backdrop it samples at hue 218 to
  235°, saturation 0.17 to 0.25: still navy. Contrast rises too (text 11.6 : 1 over pure white).
- State added: none.
- Alternatives: a fully opaque panel (loses the sense of the scene behind it); a much higher alpha
  alone (the scene's warm light still tints it).
- Medical claims: none.

## F-013 · A heartbeat a phone speaker can carry
- Date: 2026-12-17 · Owner: F · Status: accepted (not listened to by a person)
- Decision: the heartbeat's thud keeps its low fundamentals (C2 65 Hz, F2 87 Hz) but gains soft
  overtones up to the 6th harmonic (amplitudes 1, 0.7, 0.55, 0.42, 0.3, 0.2), with a low-pass that
  opens at 900 Hz and closes to 320 Hz (300 Hz on the second beat); the first beat is a little
  longer and 1 dB louder (-23 dBFS, 50 ms decay). `measureCue` gains a rough small-speaker estimate
  (the render through a 24 dB/octave high-pass at 300 Hz).
- Why: a phone speaker reproduces little below about 300 Hz, so the old heartbeat (overtones cut
  above 160 to 420 Hz) was about 10 dB quieter on that estimate than the other cues. Now: peak
  -20.7 dBFS full range (was -21.3), small-speaker peak -25.5 dBFS (was -35.7) and RMS -42.8 dBFS
  (was -52.4), next to `tap`, `cross` and `detent`; the spectral centroid moves from 118 to 199 Hz,
  still low and muffled. It stays two soft thuds with a falling pitch, once per call and never
  within 1.5 s: no beep, no tone a monitor would make.
- State added: none.
- Alternatives: a pitched "body" note an octave up (reads as a tone, closer to a beep); a louder
  heartbeat (breaks the -18 dBFS ceiling on headphones before it helps a phone).
- Medical claims: none.
