# Workstream E (content): decisions

## E-001 · Every cited page is in one catalogue with how it was checked
- Date: 2026-12-17 · Owner: E · Status: accepted
- Decision: content cites pages only through `SRC` (`src/content/sources.ts`), and each URL is marked
  `opened` (fetched and read) or `searchExcerpt` (the site refused automated fetching, so the wording
  was seen only in a search excerpt of that page). A test fails if a claim citing a non-opened page
  has `needsReview: false`.
- Why: medical accuracy (plan section 1, rule 7). NIH ODS fact sheets (403) and acog.org (402) refuse
  automated fetching, so their claims cannot honestly count as checked.
- State added: none.
- Alternatives: citing those pages as checked (untrue); dropping ACOG (the owner asked for ACOG and
  NHS both on shared guideline numbers).
- Medical claims: all of them.

## E-002 · A review note travels with every claim under review
- Date: 2026-12-17 · Owner: E · Status: accepted (field added to `src/shared/types.ts` with the
  lead's permission in the second content pull request)
- Decision: `Fact`, `FoodComponent`, `WeekContent['size']` and `BodyQuestion` carry an optional
  `reviewNote`; `needsReview` is true exactly when a note is present (shared contract test).
  `reviewItems()` lists them for the clinical reviewer.
- Why: the reviewer needs the reason next to the claim, and the list must not drift from the data.
- State added: none.
- Alternatives: a separate map of notes keyed by path (drifts when content moves); comments in code
  (not testable, not listable).
- Medical claims: none.

## E-003 · Length from the NHS, weight from ACOG, and no weight where none is sourced
- Date: 2026-12-17 · Owner: E · Status: accepted (schema extended in the second content pull request)
- Decision: `size.lengthCm` comes from the NHS week pages (opened; `size.source`); `weightG` from
  ACOG's infographic (search excerpt only), listed in `size.sources`. No allowed source gives a
  week-8 weight, so it is `null` and no weight is shown.
- Why: no invented numbers, and every page behind a number is listed, not buried in a note.
- State added: none.
- Alternatives: a commonly quoted week-8 weight (unsourced); ACOG lengths as well (not opened, and
  ACOG measures crown to rump past week 20 while the NHS measures head to heel).
- Medical claims: baby size at each key week.

## E-004 · Every week puts each nourishing substance to use; only coffee falls back
- Date: 2026-12-17 · Owner: E · Status: accepted
- Decision: each key week lists a use for every substance a food's journey carries except caffeine,
  so meal journeys end on something the baby builds that week. The fallback ending stays true for
  caffeine ("what crossed the placenta now reaches the baby"). `journeyEnding()` implements the rule
  of plan 5.6 as a pure lookup.
- Why: the link from food to this week's development is the product's point; a test guards it.
- State added: none.
- Alternatives: a use for caffeine (the baby builds nothing with it).
- Medical claims: the week `uses`.

## E-005 · Four more red flags from the NHS
- Date: 2026-12-17 · Owner: E · Status: accepted
- Decision: besides the spec's four, the safety sheet lists severe headache or vision changes, sudden
  swelling, fluid leaking and sudden breathlessness, which the NHS says need checking straight away.
  The message and all eight labels fit in 40 words.
- Why: they are the pre-eclampsia and labour signs a pregnant reader most needs to act on.
- State added: none.
- Alternatives: the spec's four only.
- Medical claims: NHS "Pregnancy symptoms you need to get help for".

## E-006 · A table of facts for the "Beyond the spec" scenes
- Date: 2026-12-17 · Owner: E · Status: accepted
- Decision: `SCENE_FACTS` holds the facts plan section 8 asks E for (villi look-alike, heartbeat
  from weeks 6 to 7, hearing from 19 to 21, startle from 26, blood volume up 40 to 50 %, head down
  by 32), with `fromWeek` or `amount` where a scene gates or animates by them; `sceneFactAt()` looks
  one up for a week.
- Why: the scenes can be built without anyone else writing a medical claim.
- State added: none.
- Alternatives: adding them to `WeekContent` (they are not tied to one key week).
- Medical claims: the six entries; the blood-volume figure is under review.

## E-007 · Amounts only where an allowed source gives them
- Date: 2026-12-17 · Owner: E · Status: accepted
- Decision: oats list no amounts (no ODS row for plain oats), and bread shows no folate (it depends
  on national flour fortification). Their journeys still show glucose and iron, which MedlinePlus,
  NIDDK and the NHS support qualitatively.
- Why: no invented numbers; Russian readers' bread is not fortified as US bread is.
- State added: none.
- Alternatives: USDA values (not an allowed source).
- Medical claims: food components.

## E-008 · Choline says only what a confirmed source says
- Date: 2026-12-17 · Owner: E · Status: accepted (revised in the third content pull request)
- Decision: every key week has one choline use, worded no more strongly than its source: "Choline
  plays a role in the baby's brain development." It cites ACOG's healthy-eating FAQ, which the
  independent reviewer opened ("Choline plays a role in your fetus's brain development"); the
  author's fetch was refused, so the claim stays `needsReview`. Eggs end their journey on it at
  every key week (tested).
- Why: choline is the egg's distinctive nutrient, and the plate's first food deserves an ending
  about it; the second pull request had removed the stronger "brain and spinal cord" claim when its
  only source, an older ACOG URL, turned out dead.
- State added: none.
- Alternatives: leave choline out and end eggs on amino acids (true but generic).
- Medical claims: one choline role, under review.

## E-009 · Content lookups never throw
- Date: 2026-12-17 · Owner: E · Status: accepted
- Decision: `stopCaption` returns `undefined` and `sceneFactAt` returns `null` for an unknown id;
  `journeyEnding` ends an unknown food on the week's fallback ending; a non-finite week counts as
  `DEFAULT_WEEK` and a week outside 4 to 40 uses the nearest key week (`weekContent` too).
- Why: ids can arrive from outside the type system (old saved keys, deep links); a missing caption
  is better than a crashed journey.
- State added: none.
- Alternatives: throwing (crashes the tour), a generic caption for an unknown stop (would put an
  unsourced sentence on screen).
- Medical claims: none.

## E-010 · A glance line per stop, saying less than its caption
- Date: 2026-12-17 · Owner: E · Status: accepted (follows the lead's default: glance while playing,
  full caption on pause or tap)
- Decision: every journey stop has a `glance` of at most 8 words in each language (and an
  `earlyGlance` beside each `early` caption), read with `stopGlance(id, week)`. A glance only
  shortens its caption: no new claim, number or simplification that changes the meaning, so it is
  not a claim of its own. It shares the caption's sources and review status, and `reviewItems()`
  shows it beside the caption so the clinical reviewer checks both together.
- Why: a stop is on screen for about 2 seconds, too short to read a 15 to 25 word caption.
- State added: none.
- Alternatives: making each glance a `Fact` with its own sources (duplicates the caption's sources
  and lets the two drift apart); shortening the captions themselves (loses the why).
- Medical claims: none new.
