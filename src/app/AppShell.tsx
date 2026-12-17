import './ui/base.css'
import { lazy, Suspense, type ComponentType } from 'react'
import App from '../App'
import { useApp } from '../core/store'
import { tr } from '../core/types'
import { PlacentaGateOverlay } from '../gate/PlacentaGateOverlay'
import { Scene } from '../scene/Scene'
import { useProfile } from '../shared/profile'
import { useAppView } from '../shared/selectors'
import type { AppView, HomeCard } from '../shared/types'
import { LabelOverlay } from '../ui/LabelOverlay'
import { isExplore } from './boot'
import { actions } from './flow'
import { APP_UI } from './i18n'
import { Home } from './screens/Home'
import { PlateScreen } from './screens/PlateScreen'
import { Settings } from './screens/Settings'
import { WeekScreen } from './screens/WeekScreen'
import { Icon } from './ui/Icon'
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
 * The Inside Nine shell (docs/BUILD_PLAN.md 5.10): the one scene, and over it whatever the derived
 * view says: a first-run screen, home with its card, settings, or the bar of the tour playing on
 * top. ?explore=1 is the legacy Body Flow 3D explorer; ?design=1 (development) is F's showcase.
 */
export function AppShell() {
  if (isExplore()) return <App />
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
  return (
    <div className="app-shell" data-quality={quality}>
      {hasWebGL && <Scene />}
      <CameraDip />
      <LabelOverlay />
      <div className="app-layer">
        {/* nothing personal shows before storage has been read */}
        {hydrated && <Screens view={view} />}
        <SceneStatus />
        <Suspense fallback={null}>
          <UpdatePrompt />
        </Suspense>
      </div>
    </div>
  )
}

function Screens({ view }: { view: AppView }) {
  const flow = view.kind === 'flow' ? view.flow : null
  const journey = view.kind === 'journey' ? view.journey : null
  return (
    <>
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
      <Presence show={!!journey && journey.kind !== 'gate'}>
        {journey && <JourneyBar key={journey.id} journey={journey} flow={view.flow} />}
      </Presence>
      {journey?.kind === 'gate' && <GateChrome />}
    </>
  )
}

/** The gate's own tray and caption are workstream D's overlay; the shell adds the way out. */
function GateChrome() {
  const lang = useApp((s) => s.lang)
  return (
    <>
      <PlacentaGateOverlay />
      <button className="app-icon-btn app-gate-close" onClick={actions.closeTour} aria-label={tr(APP_UI.close, lang)}>
        <Icon name="close" />
      </button>
    </>
  )
}
