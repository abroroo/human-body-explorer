/**
 * The body outline's material: almost invisible face-on, a soft glowing silhouette at grazing
 * angles (as before), blended between two week shapes, and a faint warm light through the skin
 * over the uterus, as if the baby lit the belly from inside.
 */
import * as THREE from 'three'
import { COLOR } from '../design/tokens'
import type { FieldUniforms } from './field'
import { GLSL_EGG } from './uterus'

export function createPregnantHullMaterial(field: FieldUniforms) {
  const baby = new THREE.Color(COLOR.baby)
  return new THREE.ShaderMaterial({
    // form shading on the high tier only (BodyHull drops DETAILED on quality 'low')
    defines: { DETAILED: '' },
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    uniforms: {
      ...field,
      uColor: { value: new THREE.Color('#f4d8c8') },
      uRimColor: { value: new THREE.Color('#fff4ee') },
      uWarm: { value: baby },
      uOpacity: { value: 1 },
      uMix: { value: 0 },
      uPreg: { value: 0 },
      uGlow: { value: 0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aPosA;
      attribute vec3 aNorA;
      attribute vec3 aPosB;
      attribute vec3 aNorB;
      uniform float uMix;
      uniform float uPreg;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vec3 p = mix(position, mix(aPosA, aPosB, uMix), uPreg);
        vec3 n = normalize(mix(normal, normalize(mix(aNorA, aNorB, uMix)), uPreg));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vN = normalize(normalMatrix * n);
        vV = normalize(-mv.xyz);
        vW = (modelMatrix * vec4(p, 1.0)).xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */ `
      ${GLSL_EGG}
      uniform vec3 uColor;
      uniform vec3 uRimColor;
      uniform vec3 uWarm;
      uniform float uOpacity;
      uniform float uGlow;
      varying vec3 vN;
      varying vec3 vV;
      varying vec3 vW;
      void main() {
        vec3 n = normalize(vN);
        float f = 1.0 - abs(dot(n, normalize(vV)));
        float rim = pow(f, 3.0);
        vec3 col = mix(uColor, uRimColor, rim * 0.6);
        float a = 0.035 + rim * 0.42;
        #ifdef DETAILED
        // soft form from a light above and to the left: the body (and the belly) reads face-on too
        float lit = max(0.0, dot(n, normalize(vec3(-0.35, 0.55, 0.75))));
        float shade = smoothstep(0.55, 1.0, lit) - 0.6 * smoothstep(0.35, 0.0, lit) * (1.0 - rim);
        a += 0.08 * max(shade, 0.0);
        col = mix(col, uRimColor, 0.3 * max(shade, 0.0));
        #endif
        // warm light through the belly
        vec3 q;
        float s = eggCoords(vW, q);
        float warm = uGlow * (1.0 - smoothstep(0.95, 1.6, s));
        col = mix(col, uWarm * 1.15, warm * 0.55);
        a += warm * (0.05 + 0.12 * rim);
        gl_FragColor = vec4(col, a * uOpacity);
      }`,
  })
}
