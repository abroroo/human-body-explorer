import * as THREE from 'three'
import { COLOR } from '../design/tokens'
import { GLSL_FRESNEL, GLSL_NOISE, GLSL_SUBSURFACE, patchMaterial } from '../shaders'

/**
 * Materials of the placental villus. Living tissue per the craft bar and in B's language
 * (src/shaders: fresnel rim, light through thin tissue): soft, slightly translucent, rim-lit by the
 * rig's cool rim light, glowing where it is thin, never glossy. The gate reads cool (COLOR.gate), the
 * baby's side warm (COLOR.baby), the mother's blood bloodRich / bloodPoor. Every colour derives
 * from a token.
 */
const c = (hex: string) => new THREE.Color(hex)
const mix = (a: string, b: string, t: number) => c(a).lerp(c(b), t)

export const GATE_PALETTE = {
  /** the cell layer's outer surface, facing the mother's blood */
  membrane: mix(COLOR.gate, COLOR.bg, 0.42),
  /** its rim light: the rig's cool rim */
  rim: c(COLOR.rimLight),
  /** light through the thin layer: cool on the mother's side */
  through: mix(COLOR.gateSoft, COLOR.gate, 0.35),
  /** the layer in section, graded from the mother's side (cool, luminous) to the baby's (warmer) */
  bandOuter: mix(COLOR.gateSoft, COLOR.gate, 0.58),
  bandInner: mix(COLOR.gate, COLOR.babySoft, 0.22).lerp(c(COLOR.bg), 0.55),
  /** inner wall: the baby's side, rosy and quiet, lit from within, so what arrives there stands out */
  core: mix(COLOR.babySoft, COLOR.baby, 0.48).lerp(c(COLOR.gate), 0.08).lerp(c(COLOR.bg), 0.8),
  coreRim: mix(COLOR.babySoft, COLOR.baby, 0.25),
  coreThrough: mix(COLOR.baby, COLOR.babySoft, 0.5),
  nuclei: mix(COLOR.gate, COLOR.gateSoft, 0.15).lerp(c(COLOR.bg), 0.25),
  fringe: mix(COLOR.gateSoft, COLOR.rimLight, 0.5),
  neighbour: mix(COLOR.gate, COLOR.bg, 0.6),
  // the baby's blood: warm, deeper and redder than the baby's own glow, so arriving substances
  // (orange iron, yellow glucose) stand out against it
  fetalIn: mix(COLOR.bloodPoor, COLOR.baby, 0.3).lerp(c(COLOR.bg), 0.15).getStyle(),
  fetalOut: mix(COLOR.bloodRich, COLOR.baby, 0.4).lerp(c(COLOR.babySoft), 0.08).getStyle(),
  maternalRich: COLOR.bloodRich,
  maternalPoor: COLOR.bloodPoor,
  halo: mix(COLOR.gate, COLOR.bg, 0.2),
  warmth: c(COLOR.baby),
  maternalHaze: c(COLOR.bloodPoor),
}

export interface TissueOpts {
  color: THREE.Color
  /** colour of the fresnel rim (default: the base colour) */
  rimColor?: THREE.Color
  rim?: number
  /** light that seems to come through the tissue (GLSL_SUBSURFACE): its tint, strength and thinness */
  through?: { tint: THREE.Color; amount: number; thin: number }
  /** how much darker the tissue gets deep inside the villus (toward its back wall): depth */
  depthShade?: number
  glow?: number
  roughness?: number
  /** strength of the living mottling (value noise in object space) */
  mottle?: number
  vertexColors?: boolean
  side?: THREE.Side
  /** see-through (sorted, no depth write) instead of opaque with a dissolve fade-in */
  translucent?: boolean
  opacity?: number
  /** the band: a slow shimmer that a 'free' substance can tint */
  shimmer?: boolean
}

/** Uniforms every tissue material exposes, animated by the scene (hover tint, shimmer). */
export interface TissueUniforms {
  uRimColor: THREE.IUniform<THREE.Color>
  uThroughTint: THREE.IUniform<THREE.Color>
  uThrough: THREE.IUniform<number>
  uThin: THREE.IUniform<number>
  uDepthShade: THREE.IUniform<number>
  uRim: THREE.IUniform<number>
  uGlow: THREE.IUniform<number>
  uTint: THREE.IUniform<THREE.Color>
  uTintMix: THREE.IUniform<number>
  uShimmer: THREE.IUniform<number>
  uTime: THREE.IUniform<number>
  uMottle: THREE.IUniform<number>
}

export function tissueMat(o: TissueOpts) {
  const m = new THREE.MeshStandardMaterial({
    color: o.color,
    roughness: o.roughness ?? 0.66,
    metalness: 0,
    vertexColors: !!o.vertexColors,
    side: o.side ?? THREE.FrontSide,
    opacity: 0,
  })
  if (o.translucent) {
    m.transparent = true
    m.depthWrite = false
  } else m.alphaHash = true // dissolve in without transparency sorting, like the gut close-ups
  const uniforms: TissueUniforms = {
    uRimColor: { value: (o.rimColor ?? o.color).clone() },
    uThroughTint: { value: (o.through?.tint ?? o.color).clone() },
    uThrough: { value: o.through?.amount ?? 0 },
    uThin: { value: o.through?.thin ?? 0.5 },
    uDepthShade: { value: o.depthShade ?? 0 },
    uRim: { value: o.rim ?? 0.45 },
    uGlow: { value: o.glow ?? 0.08 },
    uTint: { value: new THREE.Color(COLOR.gateSoft) },
    uTintMix: { value: 0 },
    uShimmer: { value: 0 },
    uTime: { value: 0 },
    uMottle: { value: o.mottle ?? 0.12 },
  }
  patchMaterial(m, {
    key: `gate-tissue-${o.shimmer ? 's' : 'p'}`,
    uniforms: uniforms as unknown as Record<string, THREE.IUniform>,
    vertexHead: 'varying vec3 vGateLocal;',
    vertexBegin: 'vGateLocal = position;',
    fragmentHead: `
      varying vec3 vGateLocal;
      uniform vec3 uRimColor; uniform float uRim; uniform float uGlow; uniform vec3 uTint; uniform float uTintMix;
      uniform vec3 uThroughTint; uniform float uThrough; uniform float uThin; uniform float uDepthShade;
      uniform float uShimmer; uniform float uTime; uniform float uMottle;
      ${GLSL_NOISE}
      ${GLSL_FRESNEL}
      ${GLSL_SUBSURFACE}`,
    fragmentColor: `
      // soft, large living variation (no fine grain: it read as dirt), a slow drift
      // two octaves are enough at this scale, and half the cost of fbm4 on a phone
      vec3 gateP = vGateLocal * 7.0 + vec3(0.0, uTime * 0.03, 0.0);
      float gateN = 0.66 * valueNoise(gateP) + 0.34 * valueNoise(gateP * 2.03);
      diffuseColor.rgb *= 1.0 - uMottle + 2.0 * uMottle * gateN;
      // depth: the back of the villus sits in shadow, the edges by the cut catch the light
      float gateDepth = smoothstep(-0.34, 0.08, vGateLocal.z);
      diffuseColor.rgb *= mix(1.0 - uDepthShade, 1.0, gateDepth);`,
    fragmentEmissive: `
      float gateFres = fresnelTerm(normal, vViewPosition, 2.2);
      vec3 gateRimCol = mix(uRimColor, uTint, uTintMix);
      totalEmissiveRadiance += gateRimCol * gateFres * uRim + mix(diffuseColor.rgb, uTint, uTintMix * 0.5) * uGlow;
      // light through thin tissue: brighter where it faces the eye, never glossy
      totalEmissiveRadiance += subsurfaceGlow(mix(uThroughTint, uTint, uTintMix * 0.4), gateFres, uThin * (0.75 + 0.5 * gateN), 0.0, uThrough) * mix(1.0 - uDepthShade * 0.6, 1.0, gateDepth);
      ${o.shimmer ? `
      float gateWave = 0.5 + 0.5 * sin(vGateLocal.y * 34.0 - uTime * 2.6 + gateN * 5.0);
      totalEmissiveRadiance += uTint * uShimmer * gateWave * (0.35 + 0.65 * gateN);` : ''}`,
  })
  m.userData.baseOpacity = o.opacity ?? 1
  return { material: m, uniforms }
}

/**
 * Quad geometry for motes with a per-instance `aMotion` (xyz: velocity in local units per second,
 * w: 0..1 "has arrived on the baby's side"). Each instanced mesh needs its own copy.
 */
export function moteGeometry(count: number) {
  const g = new THREE.PlaneGeometry(1, 1)
  g.setAttribute('aMotion', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4))
  return g
}

/**
 * Soft glowing motes (substances) as camera-facing quads in one instanced draw, additive: a bright
 * core in a soft halo, drawn out into a short streak behind it along its motion, so a single frame
 * shows where each particle is going (queues stand still, pumped batches shoot through, free
 * particles wander). Once on the baby's side a mote gets a soft ring: it has arrived.
 * Size from the instance matrix scale, colour (times brightness) from instanceColor.
 */
export function moteMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uOpacity: { value: 1 }, uCore: { value: 0.32 }, uTrail: { value: 0.11 } },
    vertexShader: /* glsl */ `
      attribute vec4 aMotion;
      uniform float uTrail;
      varying vec2 vQ;
      varying float vTail;
      varying float vArrived;
      varying vec3 vColor;
      void main() {
        mat4 mvi = modelViewMatrix * instanceMatrix;
        vec4 mv = mvi * vec4(0.0, 0.0, 0.0, 1.0);
        // size in view space, so the motes scale with the close-up when it is fitted to the screen
        float r = 0.5 * length(mvi[0].xyz);
        vec3 vel = (modelViewMatrix * vec4(aMotion.xyz, 0.0)).xyz;
        float len = length(vel.xy);
        vec2 n = len > 1e-5 ? vel.xy / len : vec2(1.0, 0.0);
        float tail = min(len * uTrail, r * 5.0);
        float along = mix(-(tail + r), r, position.x + 0.5);
        float across = position.y * 2.0 * r;
        mv.xy += n * along + vec2(-n.y, n.x) * across;
        vQ = vec2(along, across) / max(r, 1e-6);
        vTail = tail / max(r, 1e-6);
        vArrived = aMotion.w;
        #ifdef USE_INSTANCING_COLOR
          vColor = instanceColor;
        #else
          vColor = vec3(1.0);
        #endif
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uCore;
      varying vec2 vQ;
      varying float vTail;
      varying float vArrived;
      varying vec3 vColor;
      void main() {
        float dh = length(vQ);
        float ax = clamp(vQ.x, -vTail, 0.0);
        float dt = length(vec2(vQ.x - ax, vQ.y));
        float fade = vTail > 0.001 ? 1.0 + ax / vTail : 0.0;
        float core = smoothstep(uCore, uCore * 0.35, dh);
        float halo = exp(-dh * dh * 6.0) * 0.6;
        float trail = exp(-dt * dt * 10.0) * 0.5 * fade * fade;
        float ring = vArrived * exp(-pow((dh - 0.6) * 12.0, 2.0)) * 0.75;
        float a = core + halo + trail + ring;
        if (a < 0.004) discard;
        float peak = max(vColor.r, max(vColor.g, vColor.b));
        vec3 col = vColor * a + vec3(core * core * 0.14) * peak;
        gl_FragColor = vec4(col * uOpacity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: true,
  })
}

/**
 * Rings for transporters and pumps, set in the cell layer: normal blending so each ring holds its
 * substance's hue over the bright layer (additive washed them to white). Opacity is the scene's.
 */
export function siteMaterial() {
  return new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false,
  })
}
