// @vitest-environment happy-dom
import 'fake-indexeddb/auto'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EARLY_PLACENTA_WEEK, FOODS, QUESTIONS, SAFETY, weekContent } from '../../content'
import { fx } from '../../core/fx'
import { useApp } from '../../core/store'
import { buildQuestionJourney, startMealJourney } from '../../journeys'
import { registerTour, unregisterTour } from '../../tours'
import { tr, type Lang } from '../../core/types'
import { useProfile } from '../../shared/profile'
import { MAX_WORDS_PER_SCREEN, wordCount } from '../../shared/text'
import { BODY_REGIONS, KEY_WEEKS, PLATE_FOODS } from '../../shared/types'
import { actions, HOME, PLATE, WEEK_STEP } from '../flow'
import { APP_UI, fmt, REGION_NAME, t } from '../i18n'
import { isAboutBaby, questionsFor } from '../regions'
import { GATE_TOUR_ID, openPlacentaGate } from '../../gate'
import { closeTop, isOpen, startSystemBack } from '../systemBack'
import { JourneyBar } from '../ui/JourneyBar'
import { WeekScrubber } from '../ui/WeekScrubber'
import { BabyCard, BodyCard, SafetyCard } from './Cards'
import { Home } from './Home'
import { PlateScreen } from './PlateScreen'
import { WeekScreen } from './WeekScreen'

const LANGS: Lang[] = ['en', 'ru']
/** text queries see typeset copy with its non-breaking spaces turned into plain ones */
const plain = (s: string) => s.replace(/\u00a0/g, ' ')

beforeEach(() => {
  const app = useApp.getState()
  app.exitTour()
  app.setScrubWeek(null)
  app.setToday('2026-12-17')
  app.setFlow(PLATE)
  useProfile.getState().hydrate(null)
})
afterEach(cleanup)

describe('the first run on screen', () => {
  it('shows the plate foods as named buttons, in both languages', () => {
    for (const lang of LANGS) {
      act(() => useApp.getState().setLang(lang))
      render(<PlateScreen />)
      for (const id of PLATE_FOODS) expect(screen.getByRole('button', { name: new RegExp(t(FOODS[id].name, lang)) })).toBeTruthy()
      expect(screen.getByRole('heading', { name: t(APP_UI.plateTitle, lang) })).toBeTruthy()
      cleanup()
    }
  })

  it('drag to now: the slider moves by keyboard, and a set week asks to continue', () => {
    act(() => useApp.getState().setLang('en'))
    useApp.getState().setFlow(WEEK_STEP)
    render(<WeekScreen />)
    const slider = screen.getByRole('slider', { name: t(APP_UI.weekSlider, 'en') })
    expect(slider.getAttribute('aria-valuenow')).toBe('20')
    expect(screen.queryByRole('button', { name: t(APP_UI.continue, 'en') })).toBeNull()
    fireEvent.keyDown(slider, { key: 'ArrowRight' })
    expect(useProfile.getState()).toMatchObject({ mode: 'pregnant', dueDateSource: 'drag' })
    expect(useApp.getState().scrubWeek).toBeNull()
    expect(screen.getByText('Week 21')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: t(APP_UI.continue, 'en') }))
    expect(useApp.getState().flow).toEqual(HOME)
    expect(useProfile.getState().onboarded).toBe(true)
  })

  it('the typed fallback reads the date back and refuses an implausible one calmly', () => {
    act(() => useApp.getState().setLang('en'))
    render(<WeekScreen />)
    fireEvent.click(screen.getByRole('button', { name: t(APP_UI.typeInstead, 'en') }))
    const input = screen.getByLabelText(t(APP_UI.dueDate, 'en'))
    fireEvent.change(input, { target: { value: '2031-01-01' } })
    expect(screen.getByText(plain(t(APP_UI.notPlausible, 'en')))).toBeTruthy()
    fireEvent.change(input, { target: { value: '2027-05-06' } })
    fireEvent.click(screen.getByRole('button', { name: t(APP_UI.useDate, 'en') }))
    expect(useProfile.getState()).toMatchObject({ dueDate: '2027-05-06', dueDateSource: 'typed' })
  })

  it('the home scrubber keeps a looked-at week until "back to now"', () => {
    render(<WeekScrubber variant="compact" />)
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'End' })
    expect(useApp.getState().scrubWeek).toBe(40)
  })
})

describe('home', () => {
  beforeEach(() => {
    useProfile.getState().setDueDate('2027-05-06', 'drag')
    useProfile.getState().completeOnboarding()
    useApp.getState().setFlow(HOME)
    act(() => useApp.getState().setLang('en'))
  })

  it('offers its three targets and the way to the red flags', () => {
    render(<Home card={{ kind: 'none' }} />)
    for (const name of [APP_UI.baby, APP_UI.yourBody, APP_UI.plate, APP_UI.somethingWrong])
      expect(screen.getByRole('button', { name: new RegExp(t(name, 'en')) })).toBeTruthy()
    expect(screen.getByText('Week 20')).toBeTruthy()
  })

  it('a question about the baby shows when to call first, and the red flags are one tap away', () => {
    render(<BodyCard region="belly" dots={{ baby: false, questions: [] }} />)
    for (const q of questionsFor('belly', false).filter(isAboutBaby))
      if (q.whenToCall) expect(screen.getByText(plain(t(q.whenToCall.text, 'en')))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: t(APP_UI.somethingWrong, 'en') }))
    expect(useApp.getState().flow).toEqual({ kind: 'home', card: { kind: 'safety' } })
  })

  it('a body question ends on when to call, with the way to the red flags', () => {
    const q = buildQuestionJourney('kicks', 24)
    registerTour(q)
    const flow = { kind: 'home', card: { kind: 'body', region: 'belly' } } as const
    useApp.getState().setFlow(flow)
    useApp.getState().startTour(q.id)
    useApp.getState().setStep(q.steps.length - 1)
    useApp.getState().setPlaying(false)
    fx.clock.t = q.steps[q.steps.length - 1].duration
    render(<JourneyBar tour={q} flow={flow} />)
    const call = QUESTIONS.kicks.whenToCall
    if (call) expect(screen.getByText(plain(t(call.text, 'en')))).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: t(APP_UI.somethingWrong, 'en') }))
    expect(useApp.getState().flow).toEqual({ kind: 'home', card: { kind: 'safety' } })
    expect(useApp.getState().tour.id).toBeNull()
    unregisterTour(q.id)
  })

  it('offers the placenta gate from the week the placenta has taken over, not before', () => {
    useApp.getState().setScrubWeek(EARLY_PLACENTA_WEEK - 2)
    const early = render(<BabyCard />)
    expect(screen.queryByRole('button', { name: new RegExp(plain(t(APP_UI.whatCrosses, 'en')).replace('?', '')) })).toBeNull()
    early.unmount()
    useApp.getState().setScrubWeek(EARLY_PLACENTA_WEEK + 8)
    render(<BabyCard />)
    expect(screen.getByRole('button', { name: new RegExp(plain(t(APP_UI.whatCrosses, 'en')).replace('?', '')) })).toBeTruthy()
    useApp.getState().setScrubWeek(null)
  })

  it('red flags show the urgent message and every flag, never a scene', () => {
    render(<SafetyCard />)
    expect(screen.getByRole('heading', { name: t(SAFETY.urgentMessage, 'en') })).toBeTruthy()
    for (const f of SAFETY.redFlags) expect(screen.getByText(plain(t(f.label, 'en')))).toBeTruthy()
    expect(useApp.getState().tour.id).toBeNull()
  })
})

describe('week content paused', () => {
  beforeEach(() => {
    useProfile.getState().setDueDate('2027-05-06', 'drag')
    useProfile.getState().completeOnboarding()
    useApp.getState().setFlow(HOME)
    act(() => useApp.getState().setLang('en'))
  })
  afterEach(() => useProfile.getState().setPaused(false))

  it('offers no way into the pregnancy: only the way back, settings and the red flags', () => {
    act(() => actions.setWeekContentPaused(true))
    render(<Home card={{ kind: 'none' }} />)
    for (const name of [APP_UI.baby, APP_UI.yourBody, APP_UI.plate]) expect(screen.queryByRole('button', { name: t(name, 'en') })).toBeNull()
    expect(screen.queryByRole('slider')).toBeNull()
    expect(document.querySelector('.app-hotspot')).toBeNull()
    expect(screen.queryByText(/Week \d+/)).toBeNull()
    for (const name of [APP_UI.resume, APP_UI.settings, APP_UI.somethingWrong]) expect(screen.getByRole('button', { name: t(name, 'en') })).toBeTruthy()
  })

  it('a card left open behind the pause cannot show the pregnancy', () => {
    useProfile.getState().setPaused(true)
    render(<Home card={{ kind: 'baby' }} />)
    expect(screen.queryByText(plain(t(APP_UI.whatCrosses, 'en')))).toBeNull()
    expect(screen.getByText(plain(t(APP_UI.paused, 'en')))).toBeTruthy()
  })

  it('pausing ends a tour that is playing', () => {
    startMealJourney('yogurt', 20)
    expect(useApp.getState().tour.id).not.toBeNull()
    actions.setWeekContentPaused(true)
    expect(useApp.getState().tour.id).toBeNull()
    expect(useProfile.getState().paused).toBe(true)
  })

  it('turning it back on brings home back as it was', () => {
    act(() => actions.setWeekContentPaused(true))
    render(<Home card={{ kind: 'none' }} />)
    fireEvent.click(screen.getByRole('button', { name: t(APP_UI.resume, 'en') }))
    expect(useProfile.getState().paused).toBe(false)
    for (const name of [APP_UI.baby, APP_UI.yourBody, APP_UI.plate]) expect(screen.getByRole('button', { name: new RegExp(t(name, 'en')) })).toBeTruthy()
    expect(screen.getByRole('slider')).toBeTruthy()
    expect(screen.getByText('Week 20')).toBeTruthy()
  })
})

describe('one idea per screen (about 40 words: title plus caption)', () => {
  const ok = (text: string, where: string) => expect(wordCount(text), `${where}: ${text}`).toBeLessThanOrEqual(MAX_WORDS_PER_SCREEN)

  it('holds for every first-run screen, baby card, body place and the red flags, in both languages', () => {
    for (const lang of LANGS) {
      ok(`${tr(APP_UI.plateTitle, lang)} ${tr(APP_UI.plateCaption, lang)}`, 'plate')
      ok(`${tr(APP_UI.weekTitle, lang)} ${tr(APP_UI.weekNDay, lang)} ${tr(APP_UI.dueAround, lang)} 6 May 2027`, 'week')
      for (const w of KEY_WEEKS) {
        const c = weekContent(w)
        ok(`${fmt(tr(APP_UI.babyEyebrow, lang), { n: w })} ${tr(c.baby.text, lang)} ${tr(APP_UI.sizeCm, lang)} ${tr(APP_UI.headToBottom, lang)}`, `baby ${w}`)
      }
      for (const r of BODY_REGIONS) {
        const qs = questionsFor(r, false)
        const call = qs.filter(isAboutBaby).map((q) => (q.whenToCall ? tr(q.whenToCall.text, lang) : '')).join(' ')
        ok(`${tr(REGION_NAME[r], lang)} ${call} ${qs.map((q) => tr(q.ask, lang)).join(' ')}`, `body ${r}`)
      }
      ok(`${tr(SAFETY.urgentMessage, lang)} ${SAFETY.redFlags.map((f) => tr(f.label, lang)).join(' ')}`, 'safety')
    }
  })

  it('asks every question in words a person would use', () => {
    for (const q of Object.values(QUESTIONS)) for (const lang of LANGS) expect(tr(q.ask, lang).trim().length).toBeGreaterThan(0)
  })
})

describe('the system back gesture', () => {
  it('leaves Escape to the placenta gate, and hands it an Escape on back', () => {
    const stop = startSystemBack()
    openPlacentaGate()
    expect(useApp.getState().tour.id).toBe(GATE_TOUR_ID)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    // the shell did not close the gate from outside (its overlay closes itself)
    expect(useApp.getState().tour.id).toBe(GATE_TOUR_ID)
    const seen: string[] = []
    const spy = (e: KeyboardEvent) => seen.push(e.key)
    window.addEventListener('keydown', spy)
    closeTop()
    window.removeEventListener('keydown', spy)
    expect(seen).toEqual(['Escape'])
    useApp.getState().exitTour()
    stop()
  })

  it('knows when something is open above the root of the flow', () => {
    const tour = { id: null, step: 0, playing: false, speed: 1, epoch: 0 }
    const selected = null
    expect(isOpen({ flow: HOME, tour, selected })).toBe(false)
    expect(isOpen({ flow: PLATE, tour, selected })).toBe(false)
    expect(isOpen({ flow: { kind: 'home', card: { kind: 'baby' } }, tour, selected })).toBe(true)
    expect(isOpen({ flow: { kind: 'settings' }, tour, selected })).toBe(true)
    expect(isOpen({ flow: PLATE, tour: { ...tour, id: 'meal:eggs:w20' }, selected })).toBe(true)
    // the body explorer: an organ's card is open while an organ is singled out
    expect(isOpen({ flow: { kind: 'explore' }, tour, selected })).toBe(false)
    expect(isOpen({ flow: { kind: 'explore' }, tour, selected: 'heart' })).toBe(true)
  })
})
