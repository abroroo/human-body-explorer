import './ui/base.css'
import { lazy, Suspense, type ComponentType } from 'react'
import { useApp } from '../core/store'
import { GATE_TOUR_ID } from '../gate'
import { PlacentaGateOverlay } from '../gate/PlacentaGateOverlay'
import { Scene } from '../scene/Scene'
import { useProfile } from '../shared/profile'
import { useAppView } from '../shared/selectors'
import { TOUR_BY_ID } from '../tours'
import type { AppView, HomeCard } from '../shared/types'
import { LabelOverlay } from '../ui/LabelOverlay'
import { BodyHome } from './screens/BodyHome'
import { Home } from './screens/Home'
import { PlateScreen } from './screens/PlateScreen'
import { Settings } from './screens/Settings'
import { WeekScreen } from './screens/WeekScreen'
import { FollowGuide } from './ui/FollowGuide'
import { JourneyBar } from './ui/JourneyBar'
import { Presence } from './ui/Presence'
import { CameraDip, hasWebGL, SceneStatus } from './ui/SceneStatus'

// the update prompt needs the PWA plugin's virtual module: loaded only by the running app
const UpdatePrompt = lazy(() => import('./pwa'))

// workstream F's design showcase, in development builds only, if it exists yet
const showcase = import.meta.env.DEV ? Object.values(import.meta.glob<Record<string, ComponentType>>('../design/Showcase.tsx'))[0] : undefined
const Showcase = showcase
  ? lazy(async () => {
      const m = await showcase()
      return { default: m.Showcase ?? m.default ?? (() => null) }
    })
  : null

const NONE: HomeCard = { kind: 'none' }

/**
 * The shell (docs/BUILD_PLAN.md 5.10): the one scene, and over it whatever the derived view says:
 * the body explorer, the pregnancy's first run, home with its card, settings, or the bar of the
 * tour playing on top. ?explore=1 opens the body explorer (the legacy explorer is folded into it);
 * ?design=1 (development) is F's showcase.
 */
export function AppShell() {
  if (Showcase && new URLSearchParams(window.location.search).has('design'))
    return (
      <Suspense fallback={null}>
        <Showcase />
      </Suspense>
    )
  return <InsideNine />
}

function InsideNine() {
  const hydrated = useProfile((s) => s.hydrated)
  const quality = useApp((s) => s.quality)
  const view = useAppView()
  const gate = view.kind === 'journey' && view.journey.id === GATE_TOUR_ID
  return (
    <div className="app-shell" data-quality={quality}>
      {hasWebGL && <Scene />}
      <CameraDip />
      <LabelOverlay />
      <div className="app-layer">
        {/* nothing personal shows before storage has been read */}
        {hydrated && <Screens view={view} />}
        {hydrated && <FollowGuide />}
        <SceneStatus />
        <Suspense fallback={null}>
          <UpdatePrompt />
        </Suspense>
      </div>
      {/* the placenta gate (workstream D) draws its own title, tray, caption, legend and close
          button, outside the shell's layer so none of the shell's rules reach into it */}
      {hydrated && gate && <PlacentaGateOverlay />}
    </div>
  )
}

function Screens({ view }: { view: AppView }) {
  const flow = view.kind === 'flow' ? view.flow : null
  // every tour plays under the same bar: the body explorer's tours and the pregnancy's journeys
  const tour = view.kind === 'journey' ? view.journey : view.kind === 'legacyTour' ? (TOUR_BY_ID[view.tourId] ?? null) : null
  return (
    <>
      <Presence show={flow?.kind === 'explore'}>
        <BodyHome />
      </Presence>
      <Presence show={flow?.kind === 'onboarding' && flow.step === 'plate'}>
        <PlateScreen />
      </Presence>
      <Presence show={flow?.kind === 'onboarding' && flow.step === 'week'}>
        <WeekScreen />
      </Presence>
      <Presence show={flow?.kind === 'home'}>
        <Home card={flow?.kind === 'home' ? flow.card : NONE} />
      </Presence>
      <Presence show={flow?.kind === 'settings'}>
        <Settings />
      </Presence>
      <Presence show={!!tour && tour.id !== GATE_TOUR_ID}>
        {tour && <JourneyBar key={tour.id} tour={tour} flow={view.flow} />}
      </Presence>
    </>
  )
}
