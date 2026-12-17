/**
 * Inside Nine: the shared contract between workstreams A to E (see docs/BUILD_PLAN.md).
 *
 * This file is owned by the lead and frozen while the workstreams run. Do not edit it in a
 * workstream branch: if a type is wrong or missing, say so in your report and the lead changes it
 * at integration. Everything here is types and id lists only, no behaviour.
 *
 * State rule (docs/BUILD_PLAN.md, State model): every piece of app state is declared here or in
 * the inventory of the plan. Anything else must be derived with a pure function, or be transient
 * UI inside one component.
 */
import type { Path3 } from '../core/paths'
import type { L10n, Lang, Vec3 } from '../core/types'
import type { CameraSpec, EffectSpec, Tour, TourStep } from '../tours/types'

export type { L10n, Lang, Vec3 }

// =============================================================================================
// Week model (functions in shared/week.ts)
// =============================================================================================

/** Gestational week of the scene. A float while the user scrubs, clamped to [WEEK_MIN, WEEK_MAX]. */
export type Week = number

/** The eight stages that have their own fetus model and content (spec: Tech approach, Scope). */
export const KEY_WEEKS = [8, 12, 16, 20, 24, 28, 32, 40] as const
export type KeyWeek = (typeof KEY_WEEKS)[number]

// =============================================================================================
// Ids
// =============================================================================================

/** The 12 MVP foods. The first five are the first-run plate (spec: First run, step 1). */
export const FOOD_IDS = ['eggs', 'lentils', 'salmon', 'yogurt', 'coffee', 'spinach', 'beef', 'oats', 'milk', 'orange', 'broccoli', 'bread'] as const
export type FoodId = (typeof FOOD_IDS)[number]
export const PLATE_FOODS: readonly FoodId[] = ['eggs', 'lentils', 'salmon', 'yogurt', 'coffee']

/**
 * Everything a particle can stand for, in meal journeys and in the placenta gate.
 * Colours, names and absorption route: shared/substances.ts.
 */
export const SUBSTANCE_IDS = [
  'glucose',
  'aminoAcids',
  'fats',
  'dha',
  'iron',
  'calcium',
  'folate',
  'iodine',
  'choline',
  'vitaminD',
  'caffeine',
  'alcohol',
  'oxygen',
] as const
export type SubstanceId = (typeof SUBSTANCE_IDS)[number]

/** The seven nutrient dots (spec: Tracking). Phase 2 UI, listed now so data can use it. */
export const TRACKED_NUTRIENTS = ['folate', 'iron', 'iodine', 'choline', 'dha', 'calcium', 'vitaminD'] as const satisfies readonly SubstanceId[]
export type TrackedNutrientId = (typeof TRACKED_NUTRIENTS)[number]

/** The six substances of the MVP placenta gate (spec: Scope). */
export const GATE_SUBSTANCES = ['glucose', 'aminoAcids', 'iron', 'dha', 'caffeine', 'alcohol'] as const satisfies readonly SubstanceId[]
export type GateSubstanceId = (typeof GATE_SUBSTANCES)[number]

/** How a substance gets across the placenta (spec: The placenta gate). Drives workstream D's animation. */
export type GateMechanism =
  /** steady stream carried by transporters (glucose) */
  | 'facilitated'
  /**
   * taken in actively. Amino acids: pumped uphill, the baby's level ends higher than the
   * mother's. Iron: actively taken, with the baby given priority (no claim about levels).
   */
  | 'active'
  /** picked out by dedicated transporters (DHA) */
  | 'selective'
  /** diffuses across (oxygen) */
  | 'diffusion'
  /** crosses freely; the baby's level follows the mother's (caffeine, alcohol) */
  | 'free'
  /** carried across late in pregnancy (IgG) */
  | 'late'
  /** bounces off (most bacteria, blood cells) */
  | 'blocked'
  /** the rare exception (listeria) */
  | 'rare'

/** Stops of a meal journey, in order (spec: Follow a meal to the baby). 'mouth' is an optional opener. */
export const JOURNEY_STOP_IDS = ['mouth', 'stomach', 'villi', 'portal', 'liver', 'heart', 'uterineArtery', 'placenta', 'cord', 'baby'] as const
export type JourneyStopId = (typeof JOURNEY_STOP_IDS)[number]

/** Where the user taps on "Your body" (spec: Home). */
export const BODY_REGIONS = ['chest', 'belly', 'back', 'bladder'] as const
export type BodyRegion = (typeof BODY_REGIONS)[number]

/** The five MVP body questions (lead default, see BUILD_PLAN.md: Defaults). */
export const QUESTION_IDS = ['heartburn', 'breathless', 'backPain', 'peeOften', 'kicks'] as const
export type QuestionId = (typeof QUESTION_IDS)[number]

/** What the baby is building; workstream B gives each one a point inside the fetus. */
export const BABY_PARTS = ['brain', 'spinalCord', 'eyes', 'heart', 'lungs', 'liver', 'thyroid', 'bones', 'muscles', 'fat', 'blood'] as const
export type BabyPart = (typeof BABY_PARTS)[number]

/**
 * Organ ids of the existing anatomy (systems/registry.ts). Kept as a literal list so content can
 * be type-checked; shared/shared.test.ts checks it still matches the registry.
 */
export const MATERNAL_ORGAN_IDS = [
  'mouth', 'jaw', 'pharynx', 'esophagus', 'stomach', 'duodenum', 'jejunum', 'ileum', 'colon', 'rectum',
  'liver', 'gallbladder', 'pancreas',
  'heart', 'aorta', 'venaCava', 'portalVein', 'mesentericVeins', 'splenicVein', 'hepaticVeins', 'gutArteries', 'renalVessels', 'pulmonaryArteries', 'pulmonaryVeins', 'spleen',
  'lungs', 'trachea',
  'kidneys', 'ureters', 'bladder', 'adrenals',
] as const
export type MaternalOrganId = (typeof MATERNAL_ORGAN_IDS)[number]

/**
 * New structures drawn by workstream B. They obey the same TourStep / ScenePreset fields as
 * organs (show, hide, focus, xray, ghost, labels), except `systems`, which they ignore: they are
 * shown in every non-micro step unless hidden. They are also the label ids for these parts.
 */
export const PREGNANCY_PART_IDS = ['uterus', 'placenta', 'cord', 'fetus', 'uterineArteries', 'diaphragm', 'spine', 'pelvis'] as const
export type PregnancyPartId = (typeof PREGNANCY_PART_IDS)[number]

/**
 * The parts that are the pregnancy itself, hidden while week content is paused (scene mode 'body').
 * The diaphragm, spine and pelvis are the mother's own body and stay.
 */
export const PREGNANCY_ONLY_PART_IDS = ['uterus', 'placenta', 'cord', 'fetus', 'uterineArteries'] as const satisfies readonly PregnancyPartId[]

/** Anything a step, a preset or a content beat can point at. */
export type SceneTargetId = MaternalOrganId | PregnancyPartId

/** Guideline set for numbers that differ by country (spec: Regional rules). Phase 2 setting. */
export type Region = 'us' | 'uk' | 'who'

// =============================================================================================
// App state (core/store.ts useApp, shared/profile.ts useProfile, src/gate/store.ts useGate)
// =============================================================================================

/** The card open on the home scene: one of its three tap targets, or the red-flag sheet. */
export type HomeCard =
  | { kind: 'none' }
  | { kind: 'baby' }
  | { kind: 'plate' }
  | { kind: 'body'; region: BodyRegion | null }
  | { kind: 'safety' }

/**
 * Where the user is in the app: the one app-level flow, owned by workstream A.
 * Journeys, body questions and the gate are not flow states: they play on top of the flow through
 * the tour engine (useApp.tour), and the user returns to the same flow state when the tour ends.
 * The first-run journey is the tour played over { onboarding, step: 'plate' }.
 */
export type Flow =
  | { kind: 'onboarding'; step: 'plate' | 'week' }
  | { kind: 'home'; card: HomeCard }
  | { kind: 'settings' }
  /** the legacy Body Flow 3D explorer (?explore=1), for QA */
  | { kind: 'explore' }

/** What is on screen. Derived from Flow and the tour engine (shared/selectors.ts appView), never stored. */
export type AppView =
  | { kind: 'flow'; flow: Flow }
  /** a generated tour: meal journey, body question or the gate (journey.kind says which) */
  | { kind: 'journey'; journey: Journey; flow: Flow }
  /** one of the five legacy tours (explore only) */
  | { kind: 'legacyTour'; tourId: string; flow: Flow }

/** Rendering tier. Starts from device hints, can only go down during a session (A's frame monitor). */
export type QualityTier = 'high' | 'low'

/**
 * What the 3D body shows. Derived from `ProfileData.paused` and the scene week
 * (shared/selectors.ts getScene), never stored: the pregnancy at a week, or the body without it
 * while week content is paused (spec: Risks, "pause or stop"). The legacy explorer stays the
 * flow's business (`flow.kind === 'explore'`).
 */
export type SceneView = { mode: 'pregnancy'; week: number } | { mode: 'body' }
export type SceneMode = SceneView['mode']

/** Loading of the anatomy model. Derived from core/model.ts and useApp.ready (selectors.ts), never stored. */
export type LoadStatus = { kind: 'loading'; received: number; total: number } | { kind: 'ready' } | { kind: 'error'; message: string }

/**
 * The placenta gate's interaction (workstream D, src/gate/store.ts). The drag position itself is
 * transient UI and lives outside this state.
 */
export type GateState =
  | { kind: 'idle' }
  | { kind: 'dragging'; substance: GateSubstanceId }
  | { kind: 'crossing'; substance: GateSubstanceId }

/**
 * A static view used while no tour is playing (home, onboarding): the same visibility language as
 * a tour step, minus timing and effects. Never stored: workstream A derives it from the flow and the
 * scene week (src/app/presets.ts scenePreset). Organs and pregnancy parts follow it; the camera
 * follows `camera` (CameraRig, A); the hull follows `body` (BodyHull, B).
 */
export type ScenePreset = Pick<TourStep, 'systems' | 'show' | 'hide' | 'focus' | 'xray' | 'ghost' | 'body' | 'labels'> & {
  id: string
  camera?: CameraSpec
  /** organs can be tapped (default false: taps go to the shell's own hotspots) */
  pickable?: boolean
}

/** Sound cues of the audio layer (src/feedback/audio.ts). */
export const CUE_IDS = ['tap', 'open', 'close', 'pick', 'stop', 'arrive', 'heartbeat', 'cross', 'bounce', 'detent'] as const
export type CueId = (typeof CUE_IDS)[number]

/** Vibration patterns (src/feedback/haptics.ts); a no-op where the Vibration API is missing (iOS Safari). */
export const HAPTIC_IDS = ['tap', 'select', 'detent', 'success', 'heartbeat'] as const
export type HapticId = (typeof HAPTIC_IDS)[number]

export type PregnancyMode = 'pregnant' | 'guest' | 'partner'

/** What is persisted on the device (IndexedDB, workstream A). Nothing else is stored. */
export interface ProfileData {
  schemaVersion: 1
  /** null until the first run ends; 'partner' is phase 2 */
  mode: PregnancyMode | null
  /** ISO local date yyyy-mm-dd. The pregnancy anchor: the week is derived from it and today. */
  dueDate: string | null
  /** how the due date was set: dragging to "now", or the typed fallback */
  dueDateSource: 'drag' | 'typed' | null
  /** the first run (plate, journey, drag to now) is finished */
  onboarded: boolean
  /** "pause or stop": halts all week content (spec: Risks, pregnancy loss) */
  paused: boolean
  /** phase 2 setting; null = content default */
  region: Region | null
  /** content keys already seen, for the quiet "new" dot, e.g. 'week:20', 'question:heartburn' */
  seen: string[]
  /** sound cues and vibration on (sound still waits for the first user gesture); the mute control flips it */
  feedback: boolean
  /** ms since epoch of the last change */
  updatedAt: number
}

/** Storage behind the profile (workstream A implements it in src/app/storage/). */
export interface ProfileStorage {
  load(): Promise<ProfileData | null>
  save(data: ProfileData): Promise<void>
  /** "delete everything": IndexedDB, plus the language key in localStorage */
  clear(): Promise<void>
  /** "export": everything stored, as a JSON file */
  exportJson(): Promise<Blob>
}

// =============================================================================================
// Content (workstream E, src/content/)
// =============================================================================================

export type SourceOrg = 'ACOG' | 'NHS' | 'WHO' | 'NIH' | 'other'

export interface SourceRef {
  org: SourceOrg
  title: string
  /** https URL of the exact page that supports the claim */
  url: string
}

/**
 * One user-facing claim. `needsReview: false` only means the text was checked against the cited
 * page; it is not the clinical sign-off the spec requires before launch.
 * Text may contain the token {fromFood} (see shared/text.ts fillTemplate).
 */
export interface Fact {
  text: L10n
  sources: SourceRef[]
  needsReview: boolean
  /** why the claim still needs the clinical reviewer; present exactly when needsReview is true */
  reviewNote?: string
}

export interface FoodComponent {
  substance: SubstanceId
  /** amount in one serving */
  amount: number
  unit: 'g' | 'mg' | 'mcg'
  source: SourceRef
  needsReview: boolean
  /** why the amount still needs the clinical reviewer; present exactly when needsReview is true */
  reviewNote?: string
}

export interface Food {
  id: FoodId
  name: L10n
  /** fills {fromFood}: en "from this yogurt", ru "из этого йогурта" */
  fromFood: L10n
  /** fallback glyph; the shell may draw its own art per FoodId */
  emoji: string
  serving: { grams: number; label: L10n }
  /** what one serving carries, most notable first */
  components: FoodComponent[]
  /** 1 to 3 substances the meal journey shows as particles, in order */
  journey: SubstanceId[]
  /** optional calm handling note, e.g. cook eggs until firm */
  note?: Fact
}

export interface NutrientUse {
  substance: SubstanceId
  part: BabyPart
  /** ends a meal journey, e.g. "This week the bones are hardening. The calcium {fromFood} goes there." */
  fact: Fact
}

export interface WeekContent {
  week: KeyWeek
  /** "The baby": what it is building now, one sentence */
  baby: Fact
  /** where the baby close-up looks */
  babyPart: BabyPart
  /** typical size, for the real-size display */
  size: {
    lengthCm: number
    /** null when no allowed source gives a weight for this week: show no weight then */
    weightG: number | null
    measure: 'crownRump' | 'crownHeel'
    /** the page the length comes from */
    source: SourceRef
    /** every page behind the size, `source` included (length and weight may come from different pages) */
    sources?: SourceRef[]
    needsReview: boolean
    /** why the size still needs the clinical reviewer; present exactly when needsReview is true */
    reviewNote?: string
  }
  /** "Your body": one change in the mother's body now */
  body: Fact
  /** nutrient -> what the baby builds with it now; picked by the journey generator */
  uses: NutrientUse[]
  /** journey ending when the food carries nothing listed in `uses` */
  fallbackEnding: Fact
}

export interface QuestionBeat {
  /** one sentence */
  text: L10n
  /** what the scene points at during this beat */
  targets: SceneTargetId[]
}

export interface BodyQuestion {
  id: QuestionId
  region: BodyRegion
  /** short label in the region's list, e.g. "Heartburn" */
  label: L10n
  /** as the user would ask it, e.g. "Why do I get heartburn?" */
  ask: L10n
  /** 1 to 3 beats of the ~15-second scene */
  beats: QuestionBeat[]
  /** weeks when it is common; the question opens at any week */
  weeks?: [number, number]
  /** when to contact the midwife or doctor, one calm sentence */
  whenToCall?: Fact
  sources: SourceRef[]
  needsReview: boolean
  /** why the question still needs the clinical reviewer; present exactly when needsReview is true */
  reviewNote?: string
}

export interface StopContent {
  id: JourneyStopId
  /** two or three words, shown on the stop marker */
  title: L10n
  /** the one sentence of this stop; may contain {fromFood} */
  caption: Fact
  /** used instead of `caption` before week 12, where the early placenta works differently (E decides, with sources) */
  early?: Fact
  /**
   * Shown while the journey plays: at most 8 words, readable in the ~2 s a stop is on screen. It says
   * no more than `caption` (the full caption shows on pause or tap) and shares its sources and review
   * status. May contain {fromFood}.
   */
  glance?: L10n
  /** the glance for `early`, under the same rules; present only when `early` is */
  earlyGlance?: L10n
}

export interface GateFact {
  substance: GateSubstanceId
  crosses: 'yes' | 'no' | 'rarely'
  /** one sentence shown when the substance is dropped on the villus */
  caption: Fact
}

export interface SafetyContent {
  /** "Contact your midwife or doctor now" */
  urgentMessage: L10n
  /** bleeding, severe pain, reduced movements, fever: always the urgent message, never a scene */
  redFlags: { id: string; label: L10n }[]
  /** "Simplified for learning. Not medical advice." */
  disclaimer: L10n
  sources: SourceRef[]
}

// =============================================================================================
// Pregnancy anatomy layout (workstream B, src/pregnancy/layout.ts) used by C, D and A
// =============================================================================================

/**
 * Where the pregnancy structures sit at a given week, in scene units (1 = 10 cm, +Y up,
 * +Z anterior, +X the body's left). Pure and deterministic: the same week always gives the same
 * layout, so workstream C's particle paths run exactly inside workstream B's meshes.
 * Everything is already in the pregnant (displaced) space: do not deform it again.
 */
export interface PregnancyLayout {
  week: number
  uterus: { center: Vec3; radii: Vec3; fundus: Vec3 }
  placenta: { center: Vec3; normal: Vec3; radius: number }
  /** right [0] and left [1] uterine artery, from the iliac artery to the placental bed; radius = lumen */
  uterineArteries: [Path3, Path3]
  /** where each uterine artery leaves the existing iliac centerline, so C can slice the aorta there */
  uterineArteryOrigins: [{ line: 'aortaToRightIliac'; u: number }, { line: 'aortaToLeftIliac'; u: number }]
  /** umbilical cord from the placenta to the fetal umbilicus (the vein carries blood this way) */
  cord: Path3
  fetus: {
    center: Vec3
    /** crown-rump length as drawn (scene units; stylised, not a claim) */
    length: number
    umbilicus: Vec3
    /** a point inside each part, for particles and close-ups */
    parts: Record<BabyPart, Vec3>
  }
  /**
   * Points on the mother's diaphragm, spine and pelvis at this week, for camera targets and labels
   * (body questions). Optional: B fills it from `skeletalAnchors(week)` in src/pregnancy/layout;
   * until then read that function.
   */
  skeletal?: SkeletalAnchors
}

/** Points on the diaphragm, spine and pelvis at a week, in pregnant space (the shape B proposed in #10). */
export interface SkeletalAnchors {
  /** front of the left dome, risen with the week */
  diaphragm: Vec3
  /** the diaphragm's top (right dome), risen with the week */
  diaphragmTop: Vec3
  /** front of the lumbar spine (the low back), and its top and bottom ends */
  spine: Vec3
  spineTop: Vec3
  spineBottom: Vec3
  /** front of the left iliac crest; centre of the pelvic inlet */
  pelvis: Vec3
  pelvicInlet: Vec3
}

// =============================================================================================
// Journeys (workstream C, src/journeys/) played by the existing tour engine
// =============================================================================================

export type JourneyKind = 'meal' | 'question' | 'gate'

/**
 * A generated tour. It is registered with registerTour() and played with useApp.startTour(id).
 * Tour ids: `meal:<foodId>:w<week>`, `question:<questionId>:w<week>`, 'placenta-gate'.
 */
export interface Journey extends Tour {
  kind: JourneyKind
  /** integer week the journey was built for */
  week: number
  foodId?: FoodId
  questionId?: QuestionId
  /** markers for the journey bar: the tour step where each stop starts */
  stops: { id: JourneyStopId; step: number }[]
  /** closing line, also the caption of the last step */
  ending?: { text: L10n; babyPart: BabyPart; substance?: SubstanceId }
}

export const isJourney = (t: Tour | null | undefined): t is Journey => !!t && 'kind' in t && 'stops' in t

// =============================================================================================
// Cross-workstream effect specs (registered in the owner's effects.ts, used in C's journeys)
// =============================================================================================

/** Workstream D: the placental villus close-up inside a journey (not interactive). Step sets micro: 'placenta'. */
export interface PlacentaVillusSpec extends EffectSpec {
  type: 'gate:villus'
  /** particles to show crossing, in the journey's colours */
  substances: SubstanceId[]
  /** magnification badge text, e.g. "×200" */
  mag?: string
}

/** Workstream D: the interactive gate (drag a substance onto the villus). Step sets micro: 'placenta'. */
export interface PlacentaGateSpec extends EffectSpec {
  type: 'gate:interactive'
}

/** Workstream B: light up the part of the baby being built, optionally with particles arriving. */
export interface BabyFocusSpec extends EffectSpec {
  type: 'anatomy:babyFocus'
  part: BabyPart
  substance?: SubstanceId
}

/** Workstream B: the baby moves (kicks question). */
export interface KickSpec extends EffectSpec {
  type: 'anatomy:kick'
  /** kicks per second, default 0.5 */
  rate?: number
}
