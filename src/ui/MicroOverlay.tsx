import { UI } from '../core/i18n'
import { useApp } from '../core/store'
import { tr } from '../core/types'
import { useActiveStep } from '../tours'

/** Magnification badge shown while a tour step displays a microscopic scene. */
export function MicroOverlay() {
  const lang = useApp((s) => s.lang)
  const step = useActiveStep()
  const mag = step?.effects.find((e) => e.type === 'micro')?.mag as string | undefined
  if (!step?.micro || !mag) return null
  return (
    <div className="micro-badge">
      <b>{tr(UI.magnification, lang)} {mag}</b>
      <small>{tr(UI.notToScale, lang)}</small>
    </div>
  )
}
