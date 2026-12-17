import { useEffect, useState } from 'react'
import { useApp } from '../../core/store'
import { tr } from '../../core/types'
import { feedback } from '../../feedback'
import { useLoadStatus } from '../../shared/selectors'
import { PLATE_FOODS, type FoodId } from '../../shared/types'
import { actions } from '../flow'
import { APP_UI } from '../i18n'
import { OnboardingTop, Plate } from '../ui/Common'
import { stagger } from '../ui/Presence'
import './onboarding.css'

/**
 * First run, step 1 (spec: Show before ask): a softly lit body and a plate. No question, no sign-up.
 * A food picked before the body has loaded waits (transient, this screen only) and starts the
 * moment the scene is ready.
 */
export function PlateScreen() {
  const lang = useApp((s) => s.lang)
  const status = useLoadStatus()
  const [pending, setPending] = useState<FoodId | null>(null)

  useEffect(() => {
    if (pending && status.kind === 'ready') actions.pickFood(pending)
  }, [pending, status.kind])

  const pick = (id: FoodId) => {
    if (status.kind === 'ready') return actions.pickFood(id)
    feedback('tap', 'tap')
    setPending(id)
  }

  return (
    <div className="app-onb">
      <OnboardingTop />
      <section className="app-onb-bottom app-scrim-bottom" data-avoid="bottom">
        <h1 className="app-title app-enter">{tr(APP_UI.plateTitle, lang)}</h1>
        <p className="app-body app-muted app-enter" style={stagger(1)} aria-live="polite">
          {pending ? tr(APP_UI.startsSoon, lang) : tr(APP_UI.plateCaption, lang)}
        </p>
        <Plate foods={PLATE_FOODS} onPick={pick} pending={pending} label={tr(APP_UI.plateLabel, lang)} />
      </section>
    </div>
  )
}
