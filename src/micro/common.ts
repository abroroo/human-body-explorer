import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'

/**
 * Shared bits for the microscopic scenes of the absorption tour. Micro scenes are drawn in world
 * space at a loop of jejunum, so the camera seems to zoom into the gut while the body fades out.
 * Sizes are not to scale (the tour says so on screen).
 */
export const smooth = (x: number) => x * x * (3 - 2 * x)
export { add, MICRO_AT, WALL_AT, VILLI_AT, VILLUS_AT } from './places'

export interface MicroMatOpts {
  /** fresnel rim glow */
  rim?: number
  /** colour seen face-on (the "inside" showing through), mixed with the base colour at grazing angles */
  core?: string
  coreMix?: number
  opacity?: number
  roughness?: number
  side?: THREE.Side
  /** really see-through (sorted, no depth write); otherwise opaque with a dissolve fade-in */
  translucent?: boolean
  vertexColors?: boolean
  emissive?: number
  /** gentle swaying of instanced fingers (villi): amplitude at the tip, and the finger height */
  sway?: { amp: number; height: number }
}

/** MeshStandardMaterial with a soft rim and an optional "core" colour, for tissue-like surfaces. */
export function microMat(color: string, o: MicroMatOpts = {}) {
  const m = new THREE.MeshStandardMaterial({
    color,
    roughness: o.roughness ?? 0.55,
    metalness: 0,
    side: o.side ?? THREE.FrontSide,
    vertexColors: !!o.vertexColors,
    opacity: 0,
  })
  if (o.translucent) {
    m.transparent = true
    m.depthWrite = false
  } else m.alphaHash = true // stochastic fade-in without transparency sorting
  const uniforms = {
    uRim: { value: o.rim ?? 0.3 },
    uCore: { value: new THREE.Color(o.core ?? color) },
    uCoreMix: { value: o.core ? o.coreMix ?? 0.55 : 0 },
    uGlow: { value: o.emissive ?? 0.06 },
    uTime: { value: 0 },
    uSway: { value: o.sway?.amp ?? 0 },
    uSwayH: { value: o.sway?.height ?? 1 },
  }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms)
    if (o.sway)
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uSway;\nuniform float uSwayH;')
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
          #ifdef USE_INSTANCING
            vec3 ip = vec3(instanceMatrix[3]);
          #else
            vec3 ip = vec3(0.0);
          #endif
          float hh = clamp(position.y / uSwayH, 0.0, 1.0);
          transformed.x += sin(uTime * 1.1 + ip.x * 9.0 + ip.z * 7.0) * uSway * hh * hh;
          transformed.z += cos(uTime * 0.9 + ip.x * 5.0 - ip.z * 8.0) * uSway * 0.6 * hh * hh;`,
        )
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uRim;\nuniform vec3 uCore;\nuniform float uCoreMix;\nuniform float uGlow;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float fres = pow(1.0 - abs(dot(normalize(vViewPosition), normalize(vNormal))), 2.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, uCore, uCoreMix * (1.0 - fres));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * (fres * uRim + uGlow);',
      )
  }
  m.userData.baseOpacity = o.opacity ?? 1
  m.userData.uniforms = uniforms
  return m
}

/** Fades materials in (real time, so it also finishes while the tour is paused); drives sway time. */
export function useFadeIn(mats: THREE.Material[], dur = 0.8) {
  const t = useRef(0)
  useFrame((state, dt) => {
    for (const m of mats) {
      const u = m.userData.uniforms
      if (u?.uSway.value) u.uTime.value = state.clock.elapsedTime
    }
    if (t.current >= 1) return
    t.current = Math.min(1, t.current + dt / dur)
    const k = smooth(t.current)
    for (const m of mats) m.opacity = (m.userData.baseOpacity ?? 1) * k
  })
}

/** Disposes geometries and materials created for a micro scene when it unmounts. */
export function useDispose(items: { dispose: () => void }[]) {
  useEffect(() => () => items.forEach((i) => i.dispose()), [items])
}

/** World-space anchors for micro-scene labels (see micro/labels.ts for names). */
export const microAnchors = new Map<string, THREE.Vector3>()

export function useMicroAnchors(entries: Record<string, THREE.Vector3>) {
  useEffect(() => {
    for (const [k, v] of Object.entries(entries)) microAnchors.set(k, v)
    return () => {
      for (const k of Object.keys(entries)) microAnchors.delete(k)
    }
  }, [entries])
}

/** Deterministic pseudo-random numbers, so a scene looks the same on every visit. */
export function rng(seed = 1) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}
