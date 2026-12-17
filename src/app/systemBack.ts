/**
 * The system back gesture (Android, browser back) and Escape close what is open, one level at a
 * time, instead of leaving the app. One guard entry sits in the session history while something
 * is open; it is derived from the flow and the tour each time, never stored as a second state.
 */
import { useApp } from '../core/store'
import { actions } from './flow'

type Snapshot = ReturnType<typeof useApp.getState>

/** Pure: whether anything is open above the root of the current flow. */
export const isOpen = (s: Pick<Snapshot, 'flow' | 'tour'>) =>
  !!s.tour.id || s.flow.kind === 'settings' || (s.flow.kind === 'home' && s.flow.card.kind !== 'none')

/** Closes the top-most open thing: the tour, else the card or settings. */
export function closeTop() {
  const s = useApp.getState()
  if (s.tour.id) actions.closeTour()
  else if (s.flow.kind === 'settings') actions.closeSettings()
  else if (s.flow.kind === 'home' && s.flow.card.kind !== 'none') actions.closeCard()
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
    if (isOpen(useApp.getState())) {
      e.preventDefault()
      closeTop()
    }
  }

  const unsub = useApp.subscribe((s, prev) => {
    if (s.flow !== prev.flow || s.tour.id !== prev.tour.id) sync()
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
