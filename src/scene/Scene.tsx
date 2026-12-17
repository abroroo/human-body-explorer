import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import * as THREE from 'three'
import { useApp } from '../core/store'
import { PregnancyAnatomy } from '../pregnancy/PregnancyAnatomy'
import { TourRuntime } from '../tours/TourRuntime'
import { BodyHull } from './BodyHull'
import { CameraRig } from './CameraRig'
import { Labels } from './Labels'
import { Organs } from './Organs'

function Lights() {
  return (
    <>
      <hemisphereLight args={['#fff7f0', '#3a4660', 1.1]} />
      <directionalLight position={[3, 6, 8]} intensity={1.6} color="#fff6ec" />
      <directionalLight position={[-6, 2, -4]} intensity={0.7} color="#cfe0ff" />
      <directionalLight position={[0, -5, 6]} intensity={0.35} color="#ffe2d6" />
    </>
  )
}

export function Scene() {
  const select = useApp((s) => s.select)
  return (
    <Canvas
      className="scene"
      dpr={[1, 2]}
      camera={{ fov: 38, near: 0.02, far: 200, position: [0.4, 0.6, 9.2] }}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1.05 }}
      onCreated={(state) => {
        if (import.meta.env.DEV) Object.assign(window, { __three: state })
      }}
      onPointerMissed={(e) => {
        if (e.type === 'click' && !useApp.getState().tour.id && !useApp.getState().isolated) select(null)
      }}
    >
      <color attach="background" args={['#0f1724']} />
      <fog attach="fog" args={['#0f1724', 18, 40]} />
      <Lights />
      <Suspense fallback={null}>
        <Organs />
        <BodyHull />
        <PregnancyAnatomy />
        <TourRuntime />
        <Labels />
      </Suspense>
      <CameraRig />
    </Canvas>
  )
}
