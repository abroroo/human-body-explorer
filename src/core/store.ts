import { create } from 'zustand'
import type { Flow, QualityTier } from '../shared/types'
import { clampWeek, toIsoDate } from '../shared/week'
import type { Lang, SystemId } from './types'

export interface TourState {
  id: string | null
  step: number
  playing: boolean
  speed: number
  /** increments whenever a step (re)starts, so effects can reset */
  epoch: number
}

/**
 * Transient app state (not persisted, except `lang` in localStorage). Every field is listed in the
 * state inventory of docs/BUILD_PLAN.md with its owner and transitions; add nothing without it.
 */
interface AppState {
  lang: Lang
  /** legacy explore state: meaningful only while flow.kind === 'explore' */
  labels: boolean
  systems: Record<SystemId, boolean>
  selected: string | null
  hovered: string | null
  isolated: string | null
  /** the tour engine: also plays Inside Nine journeys, body questions and the gate */
  tour: TourState
  /** bumps when meshes register so derived UI (labels) can refresh */
  registryVersion: number
  /** organ meshes are built and registered */
  ready: boolean

  // --- Inside Nine -----------------------------------------------------------------------------
  /** where the user is in the app (A is the only writer). Tours play on top of it. */
  flow: Flow
  /**
   * the week being scrubbed (drag to now, the 40-week body), else null. The scene week is derived:
   * shared/selectors.ts getSceneWeek(). Set from ?week= for QA.
   */
  scrubWeek: number | null
  /** today's local date (ISO), the clock input of every week derivation; A refreshes it */
  today: string
  /** rendering tier; A's frame monitor is the only writer and never raises it within a session */
  quality: QualityTier

  setLang: (l: Lang) => void
  toggleLabels: () => void
  toggleSystem: (s: SystemId) => void
  setSystems: (s: Partial<Record<SystemId, boolean>>) => void
  select: (id: string | null) => void
  setHovered: (id: string | null) => void
  isolate: (id: string | null) => void
  wholeBody: () => void
  startTour: (id: string) => void
  exitTour: () => void
  setStep: (n: number) => void
  setPlaying: (b: boolean) => void
  setSpeed: (s: number) => void
  bumpRegistry: () => void
  setReady: () => void
  setFlow: (flow: Flow) => void
  setScrubWeek: (week: number | null) => void
  setToday: (iso: string) => void
  setQuality: (tier: QualityTier) => void
}

const initialLang: Lang = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get('lang')
    if (q === 'ru' || q === 'en') return q
    const saved = localStorage.getItem('bf3d-lang')
    if (saved === 'ru' || saved === 'en') return saved
    return navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en'
  } catch {
    return 'en'
  }
})()

/** ?week=24 deep link (QA and screenshots) starts the scene scrubbed to that week */
const initialScrubWeek: number | null = (() => {
  try {
    const q = new URLSearchParams(window.location.search).get('week')
    return q === null ? null : clampWeek(parseFloat(q))
  } catch {
    return null
  }
})()

export const ALL_SYSTEMS: Record<SystemId, boolean> = {
  digestive: true,
  helpers: true,
  circulatory: true,
  respiratory: true,
  urinary: true,
}

export const useApp = create<AppState>((set, get) => ({
  lang: initialLang,
  labels: true,
  systems: { ...ALL_SYSTEMS },
  selected: null,
  hovered: null,
  isolated: null,
  tour: { id: null, step: 0, playing: false, speed: 1, epoch: 0 },
  registryVersion: 0,
  ready: false,
  flow: { kind: 'onboarding', step: 'plate' },
  scrubWeek: initialScrubWeek,
  today: toIsoDate(new Date()),
  quality: 'high',

  setLang: (lang) => {
    try { localStorage.setItem('bf3d-lang', lang) } catch { /* private mode */ }
    document.documentElement.lang = lang
    set({ lang })
  },
  toggleLabels: () => set({ labels: !get().labels }),
  toggleSystem: (s) => set({ systems: { ...get().systems, [s]: !get().systems[s] } }),
  setSystems: (s) => set({ systems: { ...get().systems, ...s } }),
  select: (selected) => set({ selected }),
  setHovered: (hovered) => set({ hovered }),
  isolate: (isolated) => set({ isolated, selected: isolated ?? get().selected }),
  wholeBody: () => set({ isolated: null, selected: null, systems: { ...ALL_SYSTEMS } }),
  startTour: (id) =>
    set({ tour: { id, step: 0, playing: true, speed: get().tour.speed, epoch: get().tour.epoch + 1 }, selected: null, isolated: null }),
  exitTour: () => set({ tour: { ...get().tour, id: null, playing: false, epoch: get().tour.epoch + 1 } }),
  setStep: (step) => set({ tour: { ...get().tour, step, epoch: get().tour.epoch + 1 } }),
  setPlaying: (playing) => set({ tour: { ...get().tour, playing } }),
  setSpeed: (speed) => set({ tour: { ...get().tour, speed } }),
  bumpRegistry: () => set({ registryVersion: get().registryVersion + 1 }),
  setReady: () => set({ ready: true }),
  setFlow: (flow) => set({ flow }),
  setScrubWeek: (week) => {
    const w = week === null ? null : clampWeek(week)
    if (w !== get().scrubWeek) set({ scrubWeek: w })
  },
  setToday: (today) => {
    if (today !== get().today) set({ today })
  },
  setQuality: (quality) => set({ quality }),
}))
