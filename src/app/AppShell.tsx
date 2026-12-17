import { useEffect } from 'react'
import App from '../App'
import { useApp } from '../core/store'

/**
 * STUB (workstream A replaces it). The Inside Nine shell: onboarding, home, settings, the
 * journey bar, and the overlays of the other workstreams (see docs/BUILD_PLAN.md: Mounting).
 * Until then it renders the legacy Body Flow 3D explorer, so every worktree still runs;
 * ?explore=1 switches the flow to the explorer's own rules (and hides the pregnancy parts).
 */
export function AppShell() {
  useEffect(() => {
    if (new URLSearchParams(window.location.search).has('explore')) useApp.getState().setFlow({ kind: 'explore' })
  }, [])
  return <App />
}
