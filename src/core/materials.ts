import * as THREE from 'three'

export const MAX_WAVES = 4

export interface OrganUniforms {
  uHighlight: { value: number }
  uRim: { value: number }
  uTime: { value: number }
  /** wave centres along the lumen (aU space); <-1 = inactive */
  uWaveU: { value: THREE.Vector4 }
  /** per-wave amplitude in scene units (negative = squeeze inward) */
  uWaveAmp: { value: THREE.Vector4 }
  uWaveWidth: { value: number }
  uTint: { value: THREE.Color }
  uTintMix: { value: number }
}

export type OrganMaterial = THREE.MeshStandardMaterial & { userData: { uniforms: OrganUniforms } }

/**
 * Soft, clean organ material: standard PBR + gentle fresnel rim + highlight glow.
 * If the geometry has an `aU` attribute (arc-length along the organ's lumen), up to four
 * travelling contraction waves can displace the surface (peristalsis, MMC, mass movements).
 */
export function createOrganMaterial(color: string, opts: { roughness?: number; waves?: boolean } = {}): OrganMaterial {
  const uniforms: OrganUniforms = {
    uHighlight: { value: 0 },
    uRim: { value: 0.35 },
    uTime: { value: 0 },
    uWaveU: { value: new THREE.Vector4(-9, -9, -9, -9) },
    uWaveAmp: { value: new THREE.Vector4(0, 0, 0, 0) },
    uWaveWidth: { value: 0.03 },
    uTint: { value: new THREE.Color('#ffffff') },
    uTintMix: { value: 0 },
  }
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness ?? 0.55,
    metalness: 0.0,
    transparent: false,
  }) as OrganMaterial
  mat.userData.uniforms = uniforms
  const waves = !!opts.waves
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTime;
        uniform vec4 uWaveU;
        uniform vec4 uWaveAmp;
        uniform float uWaveWidth;
        ${waves ? 'attribute float aU;' : ''}
        varying float vWave;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vWave = 0.0;
        ${
          waves
            ? `{
          vec4 d = (vec4(aU) - uWaveU) / uWaveWidth;
          vec4 g = exp(-d * d);
          // squeeze ring (positive amp = inward) + a bulge just ahead of it (food being pushed)
          vec4 bulge = exp(-(d - 2.2) * (d - 2.2) * 0.5) * 0.55;
          float disp = -dot(uWaveAmp, g) + dot(uWaveAmp, bulge);
          transformed += objectNormal * disp;
          vWave = clamp(dot(abs(uWaveAmp), g) * 25.0, 0.0, 1.0);
        }`
            : ''
        }`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uHighlight;
        uniform float uRim;
        uniform float uTime;
        uniform vec3 uTint;
        uniform float uTintMix;
        varying float vWave;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uTint, uTintMix);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.78, 0.62, 0.62), vWave);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 nV = normalize(vNormal);
          float fres = pow(1.0 - abs(dot(nV, vec3(0.0, 0.0, 1.0))), 2.2);
          totalEmissiveRadiance += diffuseColor.rgb * fres * uRim;
          float pulse = 0.75 + 0.25 * sin(uTime * 4.0);
          totalEmissiveRadiance += (vec3(1.0, 0.92, 0.7) * 0.22 + diffuseColor.rgb * 0.35) * uHighlight * pulse;
          totalEmissiveRadiance += (vec3(0.9, 0.95, 1.0) * fres) * uHighlight * 0.6;
        }`,
      )
  }
  mat.customProgramCacheKey = () => (waves ? 'organ-wave' : 'organ')
  return mat
}

/** Set opacity and toggle transparency state only when it actually changes. */
export function applyOpacity(mat: THREE.Material, opacity: number) {
  const transparent = opacity < 0.995
  mat.opacity = opacity
  if (mat.transparent !== transparent) {
    mat.transparent = transparent
    mat.depthWrite = !transparent
    mat.needsUpdate = true
  }
}

/** Translucent body hull: almost invisible face-on, soft glowing silhouette at grazing angles. */
export function createHullMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      uColor: { value: new THREE.Color('#f4d8c8') },
      uRimColor: { value: new THREE.Color('#ffffff') },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * normal);
        vV = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform vec3 uRimColor;
      uniform float uOpacity;
      varying vec3 vN;
      varying vec3 vV;
      void main() {
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float rim = pow(f, 3.0);
        vec3 col = mix(uColor, uRimColor, rim * 0.6);
        float a = (0.035 + rim * 0.42) * uOpacity;
        gl_FragColor = vec4(col, a);
      }`,
  })
}
