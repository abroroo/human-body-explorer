/**
 * Shared shader utilities: GLSL chunks and one way to patch three.js standard materials.
 * Owner after the foundation: workstream B (the heaviest shader user). C and D import from here;
 * a chunk they need from each other goes through B or stays in their own directory until
 * integration. All GLSL here is original to this project.
 *
 * The legacy materials (core/materials.ts, micro/common.ts) keep their own inline snippets for
 * now; moving them onto this helper is an integration task (BUILD_PLAN.md, State model / cleanup).
 */
import type * as THREE from 'three'

/** Fresnel rim: 0 facing the camera, 1 at grazing angles. */
export const GLSL_FRESNEL = /* glsl */ `
float fresnelTerm(vec3 normal, vec3 viewDir, float power) {
  return pow(1.0 - abs(dot(normalize(normal), normalize(viewDir))), power);
}`

/** Wrapped diffuse: light bleeds past the terminator, a cheap stand-in for soft tissue scattering. */
export const GLSL_WRAP = /* glsl */ `
float wrapDiffuse(float nDotL, float wrap) {
  return max(0.0, (nDotL + wrap) / (1.0 + wrap));
}`

/** Smooth 3D value noise and a 4-octave sum, for living surfaces (no texture fetches). */
export const GLSL_NOISE = /* glsl */ `
float noiseHash(vec3 p) {
  return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
}
float valueNoise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  float a = mix(noiseHash(i), noiseHash(i + vec3(1.0, 0.0, 0.0)), f.x);
  float b = mix(noiseHash(i + vec3(0.0, 1.0, 0.0)), noiseHash(i + vec3(1.0, 1.0, 0.0)), f.x);
  float c = mix(noiseHash(i + vec3(0.0, 0.0, 1.0)), noiseHash(i + vec3(1.0, 0.0, 1.0)), f.x);
  float d = mix(noiseHash(i + vec3(0.0, 1.0, 1.0)), noiseHash(i + vec3(1.0, 1.0, 1.0)), f.x);
  return mix(mix(a, b, f.y), mix(c, d, f.y), f.z);
}
float fbm4(vec3 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 4; i++) { sum += amp * valueNoise(p); p *= 2.03; amp *= 0.5; }
  return sum;
}`

/** Rodrigues rotation of v about unit axis k by angle a (radians). */
export const GLSL_ROTATE = /* glsl */ `
vec3 rotateAxis(vec3 v, vec3 k, float a) {
  float c = cos(a), s = sin(a);
  return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
}`

/** Distance from p to the segment a-b. */
export const GLSL_SEGMENT = /* glsl */ `
float segmentDistance(vec3 p, vec3 a, vec3 b) {
  vec3 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-10), 0.0, 1.0);
  return length(pa - ba * h);
}`

/**
 * Soft living tissue without a lighting pass of its own: light that seems to come through the
 * surface. `fres` is the fresnel rim (GLSL_FRESNEL), `thin` how thin the tissue is there (0..1).
 * Returns emissive light to add: a warm rim plus a glow that thin parts let through.
 */
export const GLSL_SUBSURFACE = /* glsl */ `
vec3 subsurfaceGlow(vec3 tint, float fres, float thin, float rim, float through) {
  return tint * (rim * fres * fres + through * (0.35 + 0.65 * thin) * (0.4 + 0.6 * fres));
}`

/** Where a patch injects code into MeshStandardMaterial / MeshPhysicalMaterial shaders. */
export interface MaterialPatch {
  /** unique per patch variant: three.js compiles one program per key */
  key: string
  uniforms?: Record<string, THREE.IUniform>
  /** declarations before the vertex main() (uniforms, varyings, chunks) */
  vertexHead?: string
  /** after `#include <beginnormal_vertex>`: edit `objectNormal` (runs before vertexBegin) */
  vertexNormal?: string
  /** after `#include <begin_vertex>`: edit `transformed` (object space) */
  vertexBegin?: string
  /** after `#include <project_vertex>`: `mvPosition` and `gl_Position` are set */
  vertexEnd?: string
  /** declarations before the fragment main() */
  fragmentHead?: string
  /** after `#include <color_fragment>`: edit `diffuseColor` */
  fragmentColor?: string
  /** after `#include <normal_fragment_maps>`: edit the lit `normal` (view space) */
  fragmentNormal?: string
  /** after `#include <emissivemap_fragment>`: add to `totalEmissiveRadiance` */
  fragmentEmissive?: string
  /** after `#include <opaque_fragment>`: edit the final `gl_FragColor` (lit, before tone mapping) */
  fragmentOutput?: string
}

/** Applies a patch through onBeforeCompile. One patch per material; returns the material. */
export function patchMaterial<M extends THREE.Material>(material: M, patch: MaterialPatch): M {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, patch.uniforms ?? {})
    shader.vertexShader = injectShader(shader.vertexShader, [
      ['#include <common>', patch.vertexHead],
      ['#include <beginnormal_vertex>', patch.vertexNormal],
      ['#include <begin_vertex>', patch.vertexBegin],
      ['#include <project_vertex>', patch.vertexEnd],
    ])
    shader.fragmentShader = injectShader(shader.fragmentShader, [
      ['#include <common>', patch.fragmentHead],
      ['#include <color_fragment>', patch.fragmentColor],
      ['#include <normal_fragment_maps>', patch.fragmentNormal],
      ['#include <emissivemap_fragment>', patch.fragmentEmissive],
      ['#include <opaque_fragment>', patch.fragmentOutput],
    ])
  }
  material.customProgramCacheKey = () => patch.key
  material.userData.uniforms = patch.uniforms ?? {}
  return material
}

/** Appends code after each anchor include; throws if an anchor is missing (fail loudly in dev). */
export function injectShader(source: string, inserts: [anchor: string, code: string | undefined][]): string {
  let out = source
  for (const [anchor, code] of inserts) {
    if (!code) continue
    if (!out.includes(anchor)) throw new Error(`shader anchor not found: ${anchor}`)
    out = out.replace(anchor, `${anchor}\n${code}`)
  }
  return out
}
