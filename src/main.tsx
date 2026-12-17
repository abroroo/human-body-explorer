import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AppShell } from './app/AppShell'
import { bootShell } from './app/boot'
import './styles.css'
import { useApp } from './core/store'
import { fx } from './core/fx'
import { cam } from './core/camera'
import { labelLayout } from './core/labels'
import { bootHot } from './core/hot'
import { loadModel, useModelProgress } from './core/model'
import { useProfile } from './shared/profile'

// handy for debugging and for tools/shoot.mjs and tools/perf.mjs
Object.assign(window, { __app: useApp, __profile: useProfile, __fx: fx, __cam: cam, __labels: labelLayout, __model: useModelProgress })

// start downloading the model straight away, in parallel with React's first render
loadModel().catch(() => {
  /* shown by the loader */
})

bootShell()

bootHot(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <AppShell />
    </StrictMode>,
  ),
)
