/**
 * The system back gesture (Android, browser back) and Escape close what is open, one level at a
 * time, instead of leaving the app. One guard entry sits in the session history while something
 * is open; it is derived from the flow and the tour each time, never stored as a second state.
 */
import { useApp } from '../core/store'
import { GATE_TOUR_ID } from '../gate'
import { actions } from './flow'

type Snapshot = ReturnType<typeof useApp.getState>

/** Pure: whether anything is open above the root of the current flow. */
export const isOpen = (s: Pick<Snapshot, 'flow' | 'tour' | 'selected'>) =>
  !!s.tour.id ||
  s.flow.kind === 'settings' ||
  (s.flow.kind === 'home' && s.flow.card.kind !== 'none') ||
  (s.flow.kind === 'explore' && !!s.selected)

/**
 * Closes the top-most open thing: the tour, else the card, settings or the organ's card. The placenta gate closes
 * itself (workstream D: it resets its own state and plays its own cue) on Escape, so the back
 * gesture hands it an Escape rather than closing it from outside.
 */
export function closeTop() {
  const s = useApp.getState()
  if (s.tour.id === GATE_TOUR_ID) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
  else if (s.tour.id) actions.closeTour()
  else if (s.flow.kind === 'settings') actions.closeSettings()
  else if (s.flow.kind === 'home' && s.flow.card.kind !== 'none') actions.closeCard()
  else if (s.flow.kind === 'explore' && s.selected) actions.closeOrgan()
}

export function startSystemBack(): () => void {
  let guarded = false
  let skipPop = false

  const sync = () => {
    const open = isOpen(useApp.getState())
    if (open && !guarded) {
      history.pushState({ insideNine: 'guard' }, '')
      guarded = true
    } else if (!open && guarded) {
      // closed from the UI: drop our guard entry without acting on its pop
      guarded = false
      skipPop = true
      history.back()
    }
  }

  const onPop = () => {
    if (skipPop) {
      skipPop = false
      return
    }
    guarded = false
    closeTop()
    sync()
  }

  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || e.defaultPrevented) return
    // the gate handles its own Escape (a drag in progress first, then closing)
    if (useApp.getState().tour.id === GATE_TOUR_ID) return
    if (isOpen(useApp.getState())) {
      e.preventDefault()
      closeTop()
    }
  }

  const unsub = useApp.subscribe((s, prev) => {
    if (s.flow !== prev.flow || s.tour.id !== prev.tour.id || s.selected !== prev.selected) sync()
  })
  window.addEventListener('popstate', onPop)
  window.addEventListener('keydown', onKey)
  sync()
  return () => {
    unsub()
    window.removeEventListener('popstate', onPop)
    window.removeEventListener('keydown', onKey)
  }
}
