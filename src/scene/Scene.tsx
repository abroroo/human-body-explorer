import { Canvas, useFrame, type ThreeEvent } from '@react-three/fiber'
import { Suspense } from 'react'
import * as THREE from 'three'
import { FrameMonitor } from '../app/FrameMonitor'
import { HotspotProjector } from '../app/hotspots'
import { holdAtStopEnd } from '../app/playback'
import { organSphere } from '../core/anatomy'
import { CAMERA_FOV, focusOn } from '../core/camera'
import { useApp } from '../core/store'
import { COLOR } from '../design/tokens'
import { GATE_TOUR_ID } from '../gate'
import { PregnancyAnatomy } from '../pregnancy/PregnancyAnatomy'
import { TourRuntime } from '../tours/TourRuntime'
import { BodyHull } from './BodyHull'
import { CameraRig } from './CameraRig'
import { Labels } from './Labels'
import { Organs } from './Organs'

/** the hemisphere's ground: the raised navy, lifted a little toward the cool rim */
const GROUND = new THREE.Color(COLOR.bgRaised).lerp(new THREE.Color(COLOR.rimLight), 0.2)

/** One light rig for every scene: warm key, cool rim, soft warm fill, on the navy background. */
function Lights() {
  return (
    <>
      <hemisphereLight args={[COLOR.keyLight, GROUND, 1.1]} />
      <directionalLight position={[3, 6, 8]} intensity={1.6} color={COLOR.keyLight} />
      <directionalLight position={[-6, 2, -4]} intensity={0.7} color={COLOR.rimLight} />
      <directionalLight position={[0, -5, 6]} intensity={0.35} color={COLOR.fillLight} />
    </>
  )
}

/** a pointer that moved more than this (px) turned the body; it did not tap a part */
const TAP_SLOP = 6

/**
 * A tap on a visible organ flies to it (the user's own focus; the camera becomes theirs). Ghosted
 * organs let the tap through to the next one. An organ that can be picked (the body explorer)
 * selects itself first (Organs.tsx), and CameraRig flies to it. Not in the gate, whose camera is D's.
 */
function focusTapped(e: ThreeEvent<MouseEvent>) {
  const s = useApp.getState()
  if (s.tour.id === GATE_TOUR_ID || e.delta > TAP_SLOP) return
  for (const hit of e.intersections) {
    const o = hit.object as THREE.Mesh
    const id = o.userData.organId as string | undefined
    const mat = o.material as THREE.Material | THREE.Material[]
    if (!id || !o.visible || Array.isArray(mat) || mat.opacity < 0.2) continue
    const sphere = organSphere(id)
    if (!sphere) continue
    e.stopPropagation()
    // the organ is the user's choice: its label shows (even with labels off) and the camera flies
    useApp.getState().select(id)
    focusOn(sphere.center, sphere.radius)
    return
  }
}

/** A stop the viewer stepped to waits at its end: checked before the engine advances (priority -1). */
function StopHold() {
  useFrame((_, dt) => holdAtStopEnd(dt), -1)
  return null
}

/** The one Canvas (the body explorer and the pregnancy). Low quality renders at DPR 1. */
export function Scene() {
  const select = useApp((s) => s.select)
  const quality = useApp((s) => s.quality)
  return (
    <Canvas
      className="scene"
      dpr={quality === 'low' ? 1 : [1, 2]}
      camera={{ fov: CAMERA_FOV, near: 0.02, far: 200, position: [0.4, 0.6, 9.2] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={(state) => {
        if (import.meta.env.DEV) Object.assign(window, { __three: state })
      }}
      onPointerMissed={(e) => {
        const s = useApp.getState()
        // a tap on nothing lets go of the chosen organ (and its label), anywhere but the gate
        if (e.type === 'click' && s.selected && !s.isolated && s.tour.id !== GATE_TOUR_ID) select(null)
      }}
    >
      <color attach="background" args={[COLOR.bg]} />
      <fog attach="fog" args={[COLOR.bg, 18, 40]} />
      <Lights />
      <Suspense fallback={null}>
        <group onClick={focusTapped}>
          <Organs />
        </group>
        <BodyHull />
        <PregnancyAnatomy />
        <StopHold />
        <TourRuntime />
        <Labels />
      </Suspense>
      <CameraRig />
      <HotspotProjector />
      <FrameMonitor />
    </Canvas>
  )
}
