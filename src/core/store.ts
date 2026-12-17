import { create } from 'zustand'
import type { Lang, SystemId } from './types'

export interface TourState {
  id: string | null
  step: number
  playing: boolean
  speed: number
  /** increments whenever a step (re)starts, so effects can reset */
  epoch: number
}

interface AppState {
  lang: Lang
  labels: boolean
  systems: Record<SystemId, boolean>
  selected: string | null
  hovered: string | null
  isolated: string | null
  tour: TourState
  /** bumps when meshes register so derived UI (labels) can refresh */
  registryVersion: number
  ready: boolean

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
}))
