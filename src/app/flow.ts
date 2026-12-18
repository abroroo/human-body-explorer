/**
 * The app flow (docs/BUILD_PLAN.md 4.3). Workstream A is the only writer of useApp.flow; every
 * write goes through the actions in this file, and the pure functions say where each event leads.
 * Journeys, body questions and the gate are tours on top of the flow, not flow states.
 */
import { followGuide } from '../core/camera'
import { useApp } from '../core/store'
import { feedback } from '../feedback'
import { openPlacentaGate, preloadPlacentaGate } from '../gate'
import { startBodyQuestion, startMealJourney } from '../journeys'
import { getSceneWeek } from '../shared/selectors'
import { useProfile } from '../shared/profile'
import type { FoodId, Flow, HomeCard, QuestionId } from '../shared/types'
import { dueDateFromWeek, isPlausibleDueDate, parseIsoDate } from '../shared/week'
import { waitAfterFirstStop } from './playback'
import { eraseProfile } from './storage'

/** "Set your week": the drag-to-now screen, opened from the pregnancy's home whenever the user wants */
export const WEEK_STEP: Flow = { kind: 'onboarding', step: 'week' }
export const HOME: Flow = { kind: 'home', card: { kind: 'none' } }
/**
 * The body explorer, the app's home for everyone: a general human body (never pregnant) to turn,
 * tap and watch work. It reuses the `explore` flow; the body type is the flow (Body: this one;
 * Pregnancy: home, settings and setting the week), so no second value says which.
 */
export const BODY: Flow = { kind: 'explore' }

// --- pure transitions ----------------------------------------------------------------------------

/**
 * Where the app starts once the profile is hydrated: the body, unless this device has given the
 * pregnancy something to keep (a week, or "not pregnant"): then its home. `?explore=1` always opens
 * the body.
 */
export function bootFlow(o: { explore: boolean; onboarded: boolean }): Flow {
  if (o.explore) return BODY
  return o.onboarded ? HOME : BODY
}

/** Pure: the body type a flow belongs to. */
export const bodyType = (flow: Flow): 'body' | 'pregnancy' => (flow.kind === 'explore' ? 'body' : 'pregnancy')

/** The open home card, or none outside home. */
export const homeCard = (flow: Flow): HomeCard['kind'] => (flow.kind === 'home' ? flow.card.kind : 'none')

/** Keys of the quiet "new" dot (ProfileData.seen). */
export const weekSeenKey = (keyWeek: number) => `week:${keyWeek}`
export const questionSeenKey = (id: QuestionId) => `question:${id}`

// --- the tour layer ------------------------------------------------------------------------------

/** Starts loading the placenta gate's close-up before the user asks for it (workstream D). */
export const preloadGate = () => {
  void preloadPlacentaGate()
}

const todayDate = () => parseIsoDate(useApp.getState().today) ?? new Date()

// --- actions: the only writers of the flow --------------------------------------------------------

export const actions = {
  /** a food on the plate: its journey opens on top of the flow, its first stop plays and waits */
  pickFood(id: FoodId) {
    // null: nothing to play (week content is paused); then the tap does nothing at all
    if (startMealJourney(id, getSceneWeek()) === null) return
    waitAfterFirstStop()
    followGuide()
    feedback('pick', 'select')
  },

  askQuestion(id: QuestionId) {
    if (startBodyQuestion(id, getSceneWeek()) === null) return
    waitAfterFirstStop()
    followGuide()
    feedback('open', 'select')
    useProfile.getState().markSeen(questionSeenKey(id))
  },

  openGate() {
    // the gate may decline (week content paused): then the tap does nothing at all
    const result: unknown = openPlacentaGate()
    if (result && typeof result === 'object' && (result as { opened?: boolean }).opened === false) return
    followGuide()
    feedback('open', 'select')
  },

  closeTour() {
    feedback('close')
    followGuide()
    useApp.getState().exitTour()
  },

  /** the body type switch: the body explorer (nothing about a pregnancy is drawn or offered there) */
  chooseBody() {
    const app = useApp.getState()
    if (app.flow.kind === 'explore') return
    feedback('tap', 'tap')
    app.exitTour()
    app.setScrubWeek(null)
    app.select(null)
    followGuide()
    app.setFlow(BODY)
  },

  /** the body type switch: the pregnancy's home, with everything in it open at once (nothing asked first) */
  choosePregnancy() {
    const app = useApp.getState()
    if (app.flow.kind !== 'explore') return
    feedback('tap', 'tap')
    app.exitTour()
    app.isolate(null)
    app.select(null)
    followGuide()
    app.setFlow(HOME)
  },

  /** a system's tour (the legacy tours 1 to 5), from either body type's home */
  playTour(id: string) {
    feedback('open', 'select')
    followGuide()
    useApp.getState().startTour(id)
    waitAfterFirstStop()
  },

  /** the body explorer: close an organ's card (the organ is no longer singled out) */
  closeOrgan() {
    feedback('close')
    const app = useApp.getState()
    app.isolate(null)
    app.select(null)
  },

  /** the user looked around on their own: the guide's view again (eased, or a dip with reduced motion) */
  followGuide() {
    feedback('tap', 'tap')
    followGuide()
  },

  /** from a body question's end: straight to the red flags (the tour closes, one cue) */
  showRedFlags() {
    feedback('open', 'tap')
    followGuide()
    useApp.getState().exitTour()
    useApp.getState().setFlow({ kind: 'home', card: { kind: 'safety' } })
  },

  openCard(card: HomeCard) {
    feedback('open', 'tap')
    followGuide()
    useApp.getState().setFlow({ kind: 'home', card })
  },

  closeCard() {
    feedback('close')
    followGuide()
    useApp.getState().setFlow(HOME)
  },

  openSettings() {
    feedback('open', 'tap')
    useApp.getState().setFlow({ kind: 'settings' })
  },

  closeSettings() {
    feedback('close')
    useApp.getState().setFlow(HOME)
  },

  /** "drag to now" released: that week becomes the due date; the scrub ends */
  releaseWeek(week: number) {
    useProfile.getState().setDueDate(dueDateFromWeek(week, todayDate()), 'drag')
    useApp.getState().setScrubWeek(null)
  },

  /** the typed fallback; false (and nothing changes) when the date is not a plausible due date */
  typeDueDate(iso: string): boolean {
    if (!isPlausibleDueDate(iso, todayDate())) return false
    useProfile.getState().setDueDate(iso, 'typed')
    useApp.getState().setScrubWeek(null)
    return true
  },

  /** "Set your week", whenever the user wants it (the pregnancy's home) */
  openWeek() {
    feedback('open', 'tap')
    useApp.getState().setScrubWeek(null)
    useApp.getState().setFlow(WEEK_STEP)
  },

  /** leave "set your week" without choosing; a week already dragged or typed stays */
  closeWeek() {
    feedback('close')
    useApp.getState().setScrubWeek(null)
    useApp.getState().setFlow(HOME)
  },

  /** the week is set (dragged or typed): back to the pregnancy's home ('arrive' is C's, at journey endings) */
  finishOnboarding() {
    feedback('open', 'success')
    useProfile.getState().completeOnboarding()
    useApp.getState().setFlow(HOME)
  },

  /** "I'm not pregnant": guest mode, straight home (a scrubbed week is kept) */
  chooseGuest() {
    feedback('tap', 'tap')
    useProfile.getState().setGuest()
    useProfile.getState().completeOnboarding()
    useApp.getState().setFlow(HOME)
  },

  /**
   * "Pause week content" on or off (settings, and the paused home's way back). Pausing ends a tour
   * that is playing: nothing about the pregnancy stays on screen.
   */
  setWeekContentPaused(paused: boolean) {
    feedback('tap', 'tap')
    const app = useApp.getState()
    if (paused && app.tour.id) app.exitTour()
    useProfile.getState().setPaused(paused)
  },

  backToNow() {
    feedback('tap', 'tap')
    useApp.getState().setScrubWeek(null)
  },

  /** settings: forget everything on the device and start again at the body */
  async deleteEverything() {
    const app = useApp.getState()
    app.exitTour()
    app.setScrubWeek(null)
    await eraseProfile()
    useApp.getState().setFlow(BODY)
  },
}
