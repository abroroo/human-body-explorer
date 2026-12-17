/**
 * Materials of the pregnancy parts. All are three.js standard materials patched through
 * src/shaders (so they take the scene's light rig), with soft, rim-lit, slightly translucent
 * tissue and colour that carries meaning: the baby glows warm (COLOR.baby), the placenta's fetal
 * side reads cool (COLOR.gate), maternal blood is bloodRich / bloodPoor.
 */
import * as THREE from 'three'
import { COLOR } from '../design/tokens'
import { GLSL_FRESNEL, GLSL_NOISE, GLSL_ROTATE, GLSL_SEGMENT, GLSL_SUBSURFACE, patchMaterial } from '../shaders'
import { GLSL_FIELD, type FieldUniforms } from './field'
import { GLSL_EGG } from './uterus'

const col = (hex: string) => new THREE.Color(hex)
const glsl = (c: THREE.Color) => `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`

/** Shared fragment helpers: view vector and fresnel of the lit normal. */
const FRAG_COMMON = /* glsl */ `
${GLSL_FRESNEL}
${GLSL_SUBSURFACE}
uniform float uHighlight;
uniform float uTime;
`
const highlightGlow = /* glsl */ `
totalEmissiveRadiance += vec3(1.0, 0.86, 0.7) * uHighlight * (0.18 + 0.3 * fres) * (0.85 + 0.15 * sin(uTime * 3.0));
`

// =============================================================================================
// The baby
// =============================================================================================

export interface FetusUniforms {
  [k: string]: THREE.IUniform
  uMix: { value: number }
  uPivot: { value: THREE.Vector3[] }
  uAxis: { value: THREE.Vector3[] }
  uAngle: { value: number[] }
  uTone: { value: number }
  uGlow: { value: number }
  uTrans: { value: number }
  uEyes: { value: THREE.Vector3[] }
  uEyeAmt: { value: number }
  uEyeW: { value: number }
  uFocus: { value: THREE.Vector4 }
  uFocusColor: { value: THREE.Color }
  uFocusAmt: { value: number }
  uHighlight: { value: number }
  uTime: { value: number }
}

export function createFetusMaterial() {
  const uniforms: FetusUniforms = {
    uMix: { value: 0 },
    uPivot: { value: Array.from({ length: 8 }, () => new THREE.Vector3()) },
    uAxis: { value: Array.from({ length: 8 }, () => new THREE.Vector3(1, 0, 0)) },
    uAngle: { value: new Array(8).fill(0) },
    uTone: { value: 0.5 },
    uGlow: { value: 0.5 },
    uTrans: { value: 0.5 },
    uEyes: { value: Array.from({ length: 6 }, () => new THREE.Vector3(9, 9, 9)) },
    uEyeAmt: { value: 0 },
    uEyeW: { value: 0.006 },
    uFocus: { value: new THREE.Vector4(0, 0, 0, 0.1) },
    uFocusColor: { value: col(COLOR.baby) },
    uFocusAmt: { value: 0 },
    uHighlight: { value: 0 },
    uTime: { value: 0 },
  }
  const baby = col(COLOR.baby)
  // double-sided: skin folded into a deep crease (elbow, hip) shows as skin, never as a gap.
  // Fades dissolve (alpha hash) rather than blend, so the body never turns see-through and shows its creases from inside.
  const mat = new THREE.MeshStandardMaterial({ color: '#f2b49c', roughness: 0.6, metalness: 0, side: THREE.DoubleSide, alphaHash: true })
  return patchMaterial(mat, {
    key: 'preg-fetus',
    uniforms,
    vertexHead: /* glsl */ `
      attribute vec3 aPosB;
      attribute vec3 aNorB;
      attribute vec4 aMotion0;
      attribute vec4 aMotion1;
      attribute float aThin;
      uniform float uMix;
      uniform vec3 uPivot[8];
      uniform vec3 uAxis[8];
      uniform float uAngle[8];
      varying vec3 vLocal;
      varying float vThin;
      ${GLSL_ROTATE}
      void turnPart(int i, float w, inout vec3 p, inout vec3 n) {
        float a = uAngle[i] * w;
        if (abs(a) < 1e-5) return;
        p = uPivot[i] + rotateAxis(p - uPivot[i], uAxis[i], a);
        n = rotateAxis(n, uAxis[i], a);
      }`,
    vertexNormal: /* glsl */ `
      vec3 pregP = mix(position, aPosB, uMix);
      vec3 pregN = normalize(mix(normal, aNorB, uMix));
      // gentle life: knees and hips, then arms, then the head (children before parents);
      // channels: 0 head, 1 armL, 2 armR, 3 breath, 4 legL, 5 legR, 6 kneeL, 7 kneeR
      turnPart(6, aMotion1.z, pregP, pregN);
      turnPart(7, aMotion1.w, pregP, pregN);
      turnPart(4, aMotion1.x, pregP, pregN);
      turnPart(5, aMotion1.y, pregP, pregN);
      turnPart(1, aMotion0.y, pregP, pregN);
      turnPart(2, aMotion0.z, pregP, pregN);
      turnPart(0, aMotion0.x, pregP, pregN);
      pregP += uAxis[3] * dot(pregP - uPivot[3], uAxis[3]) * uAngle[3] * aMotion0.w;
      objectNormal = pregN;
      vLocal = pregP;
      vThin = aThin;`,
    vertexBegin: 'transformed = pregP;',
    fragmentHead: /* glsl */ `
      ${FRAG_COMMON}
      ${GLSL_SEGMENT}
      uniform float uTone;
      uniform float uGlow;
      uniform float uTrans;
      uniform vec3 uEyes[6];
      uniform float uEyeAmt;
      uniform float uEyeW;
      uniform vec4 uFocus;
      uniform vec3 uFocusColor;
      uniform float uFocusAmt;
      varying vec3 vLocal;
      varying float vThin;
      // distance to the quadratic curve through a, m (at its middle) and b, as five segments
      float lidDistance(vec3 p, vec3 a, vec3 m, vec3 b) {
        vec3 c = 2.0 * m - 0.5 * (a + b);
        if (dot(p - m, p - m) > dot(b - a, b - a)) return 1e3;
        float d = 1e3;
        vec3 prev = a;
        for (int i = 1; i <= 5; i++) {
          float t = float(i) / 5.0;
          vec3 q = mix(mix(a, c, t), mix(c, b, t), t);
          d = min(d, segmentDistance(p, prev, q));
          prev = q;
        }
        return d;
      }`,
    fragmentColor: /* glsl */ `
      // rosy and see-through early, warm peach later
      vec3 rosy = vec3(0.9, 0.5, 0.48);
      vec3 peach = vec3(0.94, 0.66, 0.53);
      diffuseColor.rgb = mix(rosy, peach, uTone);
      // closed eyes: a soft lid line, a smooth curve through inner, middle and outer points
      float dEye = min(lidDistance(vLocal, uEyes[0], uEyes[1], uEyes[2]), lidDistance(vLocal, uEyes[3], uEyes[4], uEyes[5]));
      float lid = 1.0 - smoothstep(uEyeW * 0.35, uEyeW, dEye);
      diffuseColor.rgb *= 1.0 - 0.3 * lid * uEyeAmt;`,
    fragmentEmissive: /* glsl */ `
      float fres = fresnelTerm(normal, normalize(vViewPosition), 1.0);
      // light seems to come through: a warm rim, and more glow where the body is thin
      totalEmissiveRadiance += subsurfaceGlow(${glsl(baby)}, fres, vThin, 0.3 + 0.45 * uGlow, 0.07 + 0.18 * uTrans);
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.1, 0.07, 0.06);
      float fd = length(vLocal - uFocus.xyz) / max(uFocus.w, 1e-4);
      float focus = pow(max(0.0, 1.0 - fd), 2.0);
      totalEmissiveRadiance += uFocusColor * uFocusAmt * focus * (0.75 + 0.25 * sin(uTime * 4.0));
      ${highlightGlow}`,
  })
}

// =============================================================================================
// The uterus (a membrane drawn twice: inner side first, then the outer side), and the early sac
// =============================================================================================

export interface UterusUniforms {
  [k: string]: THREE.IUniform
  uKick: { value: THREE.Vector4 }
  uHighlight: { value: number }
  uTime: { value: number }
  uFade: { value: number }
}

/**
 * The uterus wall. Positions are unit directions; the vertex shader puts them on the egg of the
 * week (field uniforms). `inner` draws the back faces: the warm, lit inside of the cavity.
 */
export function createUterusMaterial(field: FieldUniforms, inner: boolean, detailed: boolean) {
  const uniforms: UterusUniforms = {
    uKick: { value: new THREE.Vector4(0, -100, 0, 0) },
    uHighlight: { value: 0 },
    uTime: { value: 0 },
    uFade: { value: 1 },
  }
  const all = { ...field, ...uniforms }
  const mat = new THREE.MeshStandardMaterial({
    color: inner ? '#d97c7a' : '#ec9e9a',
    roughness: 0.55,
    metalness: 0,
    transparent: true,
    depthWrite: false,
    side: inner ? THREE.BackSide : THREE.FrontSide,
  })
  const m = patchMaterial(mat, {
    key: `preg-uterus-${inner ? 'in' : 'out'}-${detailed ? 'hi' : 'lo'}`,
    uniforms: all,
    vertexHead: /* glsl */ `
      ${GLSL_EGG}
      uniform vec4 uKick;
      varying vec3 vQ;`,
    vertexNormal: /* glsl */ `
      vec3 eggQ = normalize(position);
      objectNormal = eggNormal(eggQ);
      vQ = eggQ;`,
    vertexBegin: /* glsl */ `
      transformed = eggPoint(eggQ, 0.0);
      // a kick from inside lifts the wall a little
      vec3 kd = transformed - uKick.xyz;
      transformed += objectNormal * uKick.w * exp(-dot(kd, kd) / 0.035);`,
    fragmentHead: /* glsl */ `
      ${FRAG_COMMON}
      ${detailed ? GLSL_NOISE : ''}
      uniform float uFade;
      varying vec3 vQ;`,
    fragmentColor: /* glsl */ `
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);
      ${detailed ? 'float fib = fbm4(vec3(vQ.x * 4.0, vQ.y * 1.3, vQ.z * 4.0) + vec3(0.0, uTime * 0.01, 0.0));' : 'float fib = 0.5;'}
      diffuseColor.rgb *= 0.82 + 0.36 * fib;
      ${
        inner
          ? 'diffuseColor.a *= uFade * mix(0.2, 0.42, fres);'
          : 'diffuseColor.a *= uFade * mix(0.07, 0.62, pow(fres, 1.4));'
      }`,
    fragmentEmissive: /* glsl */ `
      ${
        inner
          ? 'totalEmissiveRadiance += vec3(1.0, 0.62, 0.48) * (0.16 + 0.22 * (1.0 - fres));'
          : 'totalEmissiveRadiance += vec3(1.0, 0.68, 0.58) * (0.05 + 0.3 * fres * fres);'
      }
      ${highlightGlow}`,
  })
  return m
}

/** The early amniotic sac: a faint, glowing bubble around the embryo. */
export function createSacMaterial() {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 }, uFade: { value: 1 } }
  const mat = new THREE.MeshStandardMaterial({ color: '#ffe8e2', roughness: 0.3, metalness: 0, transparent: true, depthWrite: false })
  return patchMaterial(mat, {
    key: 'preg-sac',
    uniforms,
    fragmentHead: `${FRAG_COMMON}\nuniform float uFade;`,
    fragmentColor: /* glsl */ `
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);
      diffuseColor.a *= uFade * (0.04 + 0.5 * pow(fres, 2.2));`,
    fragmentEmissive: `totalEmissiveRadiance += vec3(1.0, 0.85, 0.78) * (0.1 + 0.35 * fres * fres);\n${highlightGlow}`,
  })
}

// =============================================================================================
// Placenta, cord, arteries
// =============================================================================================

/** Placenta: maternal side deep red against the wall; fetal side cool and glossy with branching vessels. */
export function createPlacentaMaterial() {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 } }
  const gate = col(COLOR.gate)
  const poor = col(COLOR.bloodPoor)
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5, metalness: 0 })
  return patchMaterial(mat, {
    key: 'preg-placenta',
    uniforms,
    vertexHead: 'attribute vec3 aPolar;\nvarying vec3 vPolar;',
    vertexBegin: 'vPolar = aPolar;',
    fragmentHead: `${FRAG_COMMON}\n${GLSL_NOISE}\nvarying vec3 vPolar;`,
    fragmentColor: /* glsl */ `
      // vPolar: x = distance from the cord insertion (0..1), y = angle (0..1), z = 1 fetal side
      float rho = vPolar.x, ang = vPolar.y * 6.2831853;
      vec3 maternal = ${glsl(poor)} * (0.8 + 0.4 * fbm4(vec3(cos(ang), sin(ang), rho) * 5.0));
      // vessels fan out from the cord and branch, thinning toward the rim
      float wob = valueNoise(vec3(rho * 7.0, ang * 1.5, 1.0)) - 0.5;
      float v1 = abs(sin(ang * 4.0 + wob * 1.6));
      float v2 = abs(sin(ang * 9.0 + wob * 3.0 + 1.3));
      float vessel = (1.0 - smoothstep(0.0, 0.14 * (1.0 - 0.6 * rho), v1)) + (1.0 - smoothstep(0.0, 0.08, v2)) * smoothstep(0.3, 0.6, rho);
      vessel *= 1.0 - smoothstep(0.82, 1.0, rho);
      vec3 fetal = mix(vec3(0.42, 0.13, 0.22) + ${glsl(gate)} * 0.06, vec3(0.6, 0.08, 0.16), clamp(vessel, 0.0, 1.0) * 0.8);
      diffuseColor.rgb = mix(maternal, fetal, vPolar.z);
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);`,
    fragmentEmissive: /* glsl */ `
      totalEmissiveRadiance += mix(${glsl(poor)} * 0.2, ${glsl(gate)} * 0.22 * fres * fres + diffuseColor.rgb * 0.1, vPolar.z) * (0.4 + fres);
      ${highlightGlow}`,
  })
}

/** The cord: pearly, translucent jelly with one warm vein and two cooler arteries spiralling inside. */
export function createCordMaterial() {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 }, uTwist: { value: 9 } }
  const rich = col(COLOR.bloodRich)
  const poor = col(COLOR.bloodPoor)
  const mat = new THREE.MeshStandardMaterial({ color: '#dfe3f0', roughness: 0.35, metalness: 0 })
  return patchMaterial(mat, {
    key: 'preg-cord',
    uniforms,
    vertexHead: 'varying vec2 vCord;',
    vertexBegin: 'vCord = uv;',
    fragmentHead: `${FRAG_COMMON}\nuniform float uTwist;\nvarying vec2 vCord;`,
    fragmentColor: /* glsl */ `
      float a = fract(vCord.y - vCord.x * uTwist);
      float vein = 1.0 - smoothstep(0.08, 0.15, abs(a - 0.5));
      float art1 = 1.0 - smoothstep(0.04, 0.09, abs(fract(a + 0.33) - 0.5));
      float art2 = 1.0 - smoothstep(0.04, 0.09, abs(fract(a + 0.67) - 0.5));
      vec3 jelly = vec3(0.86, 0.88, 0.95);
      diffuseColor.rgb = mix(jelly, ${glsl(rich)} * 0.9, vein * 0.55);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(poor)} * 1.2, max(art1, art2) * 0.45);
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);`,
    fragmentEmissive: /* glsl */ `
      totalEmissiveRadiance += vec3(0.75, 0.8, 1.0) * fres * fres * 0.45 + diffuseColor.rgb * 0.1;
      ${highlightGlow}`,
  })
}

/** Uterine arteries: oxygen-rich maternal blood, softly glowing. */
export function createArteryMaterial() {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 } }
  const mat = new THREE.MeshStandardMaterial({ color: COLOR.bloodRich, roughness: 0.45, metalness: 0 })
  return patchMaterial(mat, {
    key: 'preg-artery',
    uniforms,
    fragmentHead: FRAG_COMMON,
    fragmentColor: 'diffuseColor.rgb *= 0.82;\nfloat fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);',
    fragmentEmissive: `totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 0.35 * fres * fres);\n${highlightGlow}`,
  })
}

// =============================================================================================
// Diaphragm, spine, pelvis
// =============================================================================================

/** The diaphragm: a thin muscle dome with a pale tendon centre, moved by the organ field. */
export function createDiaphragmMaterial(field: FieldUniforms) {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 }, uPregOn: { value: 1 } }
  const mat = new THREE.MeshStandardMaterial({ color: '#d9827e', roughness: 0.55, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  return patchMaterial(mat, {
    key: 'preg-diaphragm',
    uniforms: { ...field, ...uniforms },
    vertexHead: `${GLSL_FIELD}\nuniform float uPregOn;\nattribute vec2 aDome;\nvarying vec2 vDome;`,
    vertexBegin: 'vDome = aDome;\nif (uPregOn > 0.5) transformed = pregDisplaceAnchors(transformed);',
    fragmentHead: `${FRAG_COMMON}\nvarying vec2 vDome;`,
    fragmentColor: /* glsl */ `
      // vDome: x = 0 at the central tendon .. 1 at the rim; y = angle (0..1)
      float tendon = 1.0 - smoothstep(0.2, 0.36, vDome.x);
      float fibres = 0.5 + 0.5 * sin(vDome.y * 6.2831853 * 70.0);
      diffuseColor.rgb = mix(diffuseColor.rgb * (0.88 + 0.16 * fibres), vec3(0.93, 0.86, 0.84), tendon);
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);
      diffuseColor.a *= 0.3 + 0.45 * fres;`,
    fragmentEmissive: `totalEmissiveRadiance += vec3(1.0, 0.7, 0.66) * fres * 0.2;\n${highlightGlow}`,
  })
}

/** Bone: soft ivory, matte, rim-lit. Opaque unless faded. */
export function createBoneMaterial(key: string) {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 } }
  const mat = new THREE.MeshStandardMaterial({ color: '#eadfcd', roughness: 0.7, metalness: 0 })
  return patchMaterial(mat, {
    key: `preg-bone-${key}`,
    uniforms,
    fragmentHead: FRAG_COMMON,
    fragmentColor: 'float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);',
    fragmentEmissive: `totalEmissiveRadiance += vec3(0.95, 0.9, 1.0) * fres * fres * 0.28 + diffuseColor.rgb * 0.04;\n${highlightGlow}`,
  })
}

/** Intervertebral discs: pale blue-white cushions. */
export function createDiscMaterial() {
  const m = createBoneMaterial('disc')
  m.color.set('#cfdbe8')
  return m
}
