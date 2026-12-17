/**
 * Keeps useApp.today current (workstream A is its only writer): at boot, whenever the page becomes
 * visible again, and at local midnight. Every week derivation reads `today`, so the week moves on by
 * itself and nothing else stores a week.
 */
import { useApp } from '../core/store'
import { toIsoDate } from '../shared/week'

/** Pure: milliseconds from `now` to just after the next local midnight (at least one second). */
export function msUntilNextMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1)
  return Math.max(1000, next.getTime() - now.getTime())
}

/** Starts the clock; returns a stop function. `now` is injectable for tests. */
export function startClock(now: () => Date = () => new Date()): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null
  const tick = () => useApp.getState().setToday(toIsoDate(now()))
  const schedule = () => {
    if (timer) clearTimeout(timer)
    // timers in background tabs are throttled: the visibility handler below catches up
    timer = setTimeout(() => {
      tick()
      schedule()
    }, msUntilNextMidnight(now()))
  }
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return
    tick()
    schedule()
  }
  tick()
  schedule()
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('pageshow', onVisible)
  return () => {
    if (timer) clearTimeout(timer)
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('pageshow', onVisible)
  }
}
