import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { useApp } from '../core/store'
import { createFrameMonitor, pinnedQuality } from './quality'

const PINNED = typeof window !== 'undefined' && pinnedQuality(window.location.search) !== null

/**
 * Lives inside the Canvas. Lowers useApp.quality after sustained slow frames (never raises it);
 * idle while the model is still building, while the page is hidden, and when ?quality= pins it.
 */
export function FrameMonitor() {
  const monitor = useRef(createFrameMonitor())
  useFrame((_, dt) => {
    const s = useApp.getState()
    if (PINNED || s.quality === 'low' || !s.ready || document.visibilityState !== 'visible') return
    if (monitor.current(dt * 1000)) s.setQuality('low')
  })
  return null
}
