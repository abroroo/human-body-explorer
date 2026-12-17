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
  /** the key light's direction in view space (set each frame), for the warm terminator */
  uKeyDir: { value: THREE.Vector3 }
}

export function createFetusUniforms(): FetusUniforms {
  return {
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
    uKeyDir: { value: new THREE.Vector3(0.3, 0.6, 0.75).normalize() },
  }
}

const FETUS_VERTEX_HEAD = /* glsl */ `
  attribute vec3 aPosB;
  attribute vec3 aNorB;
  attribute vec4 aMotion0;
  attribute vec4 aMotion1;
  attribute float aThin;
  attribute float aAo;
  attribute float aAoB;
  uniform float uMix;
  uniform vec3 uPivot[8];
  uniform vec3 uAxis[8];
  uniform float uAngle[8];
  varying vec3 vLocal;
  varying float vThin;
  varying float vAo;
  ${GLSL_ROTATE}
  void turnPart(int i, float w, inout vec3 p, inout vec3 n) {
    float a = uAngle[i] * w;
    if (abs(a) < 1e-5) return;
    p = uPivot[i] + rotateAxis(p - uPivot[i], uAxis[i], a);
    n = rotateAxis(n, uAxis[i], a);
  }`

const FETUS_VERTEX_NORMAL = /* glsl */ `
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
  vThin = aThin;
  vAo = mix(aAo, aAoB, uMix);`

/**
 * The baby. Soft and warm rather than matte: a velvety sheen, a warm rim, light that seems to come
 * through thin parts and glow in the folds between them (where a crease would read as a dark cut,
 * it reads as warmer, deeper skin instead), all in the shared baby colour.
 *
 * `depthOnly` builds the twin used as a depth pre-pass when the baby is held translucent (a step
 * x-rays it): only its nearest surface is then blended, never its folds from inside.
 * Both twins share one set of uniforms.
 */
export function createFetusMaterial(opts: { uniforms?: FetusUniforms; depthOnly?: boolean; detailed?: boolean } = {}) {
  const uniforms = opts.uniforms ?? createFetusUniforms()
  // quality 'low': no sheen, no transmission band, no inner or fold glow (rim and fold tint stay)
  const detailed = opts.detailed ?? true
  const baby = col(COLOR.baby)
  // double-sided: skin folded into a deep crease shows as skin, never as a gap; the back of a fold is
  // lit like its front (see fragmentNormal), so folds never show as dark slits
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#f0b39b',
    roughness: 0.55,
    metalness: 0,
    sheen: detailed ? 0.7 : 0,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#ffd2bf'),
    side: THREE.DoubleSide,
  })
  if (opts.depthOnly) {
    // in the transparent pass (so it sorts after what lies behind the baby), writing depth only
    mat.colorWrite = false
    mat.transparent = true
    mat.depthWrite = true
    return patchMaterial(mat, { key: 'preg-fetus-depth', uniforms, vertexHead: FETUS_VERTEX_HEAD, vertexNormal: FETUS_VERTEX_NORMAL, vertexBegin: 'transformed = pregP;' })
  }
  return patchMaterial(mat, {
    key: detailed ? 'preg-fetus' : 'preg-fetus-lo',
    uniforms,
    vertexHead: FETUS_VERTEX_HEAD,
    vertexNormal: FETUS_VERTEX_NORMAL,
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
      uniform vec3 uKeyDir;
      varying vec3 vLocal;
      varying float vThin;
      varying float vAo;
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
      vec3 rosy = vec3(0.88, 0.47, 0.45);
      vec3 peach = vec3(0.93, 0.62, 0.5);
      diffuseColor.rgb = mix(rosy, peach, uTone);
      // folds: deeper, redder skin (light passing through more tissue), never black
      float fold = smoothstep(0.05, 0.75, vAo);
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(0.92, 0.62, 0.56), fold * 0.75);
      // closed eyes: a soft lid line, a smooth curve through inner, middle and outer points
      float dEye = min(lidDistance(vLocal, uEyes[0], uEyes[1], uEyes[2]), lidDistance(vLocal, uEyes[3], uEyes[4], uEyes[5]));
      float lid = 1.0 - smoothstep(uEyeW * 0.35, uEyeW, dEye);
      diffuseColor.rgb *= 1.0 - 0.28 * lid * uEyeAmt;`,
    // the back of a fold is lit as its front: no dark slits where skin folds into a crease
    fragmentNormal: 'normal = normalize(vNormal);',
    fragmentEmissive: /* glsl */ `
      float fres = fresnelTerm(normal, normalize(vViewPosition), 1.0);
      vec3 warm = ${glsl(baby)};
      // a warm, soft rim, stronger where light passes the edge
      totalEmissiveRadiance += mix(warm, vec3(1.0, 0.82, 0.7), 0.35) * pow(fres, 2.2) * (0.42 + 0.4 * uGlow);
      ${
        detailed
          ? `// subsurface: light bleeds past the terminator into the shadow side, warm and reddish
      float nl = dot(normal, uKeyDir);
      float band = max(0.0, (nl + 0.55) / 1.55) - max(0.0, nl);
      totalEmissiveRadiance += vec3(0.95, 0.38, 0.26) * band * (0.32 + 0.25 * uTrans);
      // light from inside: through thin parts, and gathered in the folds
      totalEmissiveRadiance += warm * (0.05 + 0.13 * uTrans) * (0.5 + vThin) * (1.0 - 0.5 * fres);
      totalEmissiveRadiance += warm * 0.16 * fold;`
          : ''
      }
      totalEmissiveRadiance += diffuseColor.rgb * vec3(0.08, 0.055, 0.045);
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

/**
 * Placenta: a soft, spongy cushion of warm rose-red lobes, partly translucent; its fetal side
 * carries fine vessels fanning from the cord insertion, a pearly raised knot at the centre, with a
 * cool sheen at the rim (the gate colour).
 */
export function createPlacentaMaterial() {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 } }
  const gate = col(COLOR.gate)
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.62, metalness: 0, transparent: true, opacity: 0.9 })
  return patchMaterial(mat, {
    key: 'preg-placenta',
    uniforms,
    vertexHead: 'attribute vec3 aPolar;\nvarying vec3 vPolar;',
    vertexBegin: 'vPolar = aPolar;',
    fragmentHead: /* glsl */ `
      ${FRAG_COMMON}
      ${GLSL_NOISE}
      varying vec3 vPolar;
      // distance to the nearest cell edge: soft lobes (cotyledons)
      float lobes(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        float d1 = 8.0, d2 = 8.0;
        for (int y = -1; y <= 1; y++)
          for (int x = -1; x <= 1; x++) {
            vec2 g = vec2(float(x), float(y));
            vec2 o = vec2(noiseHash(vec3(i + g, 1.0)), noiseHash(vec3(i + g, 2.0))) * 0.8 + 0.1;
            float d = length(g + o - f);
            if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
          }
        return d2 - d1;
      }`,
    fragmentColor: /* glsl */ `
      // vPolar: x = distance from the cord insertion (0..1), y = angle (0..1), z = 1 fetal side
      float rho = vPolar.x, ang = vPolar.y * 6.2831853;
      vec2 plane = vec2(cos(ang), sin(ang)) * rho;
      float edge = lobes(plane * 6.0);
      float groove = 1.0 - smoothstep(0.0, 0.18, edge);
      float sponge = fbm4(vec3(plane * 22.0, 3.0));
      vec3 lobe = mix(vec3(0.86, 0.36, 0.36), vec3(0.95, 0.5, 0.46), sponge);
      lobe = mix(lobe, vec3(0.62, 0.2, 0.25), groove * 0.55);
      // fine vessels fan out from the cord and branch, thinning toward the rim
      float wob = valueNoise(vec3(rho * 7.0, ang * 1.5, 1.0)) - 0.5;
      float v1 = abs(sin(ang * 4.0 + wob * 1.6));
      float v2 = abs(sin(ang * 9.0 + wob * 3.0 + 1.3));
      float vessel = (1.0 - smoothstep(0.0, 0.09 * (1.0 - 0.6 * rho), v1)) + (1.0 - smoothstep(0.0, 0.05, v2)) * smoothstep(0.3, 0.6, rho);
      vessel = clamp(vessel * (1.0 - smoothstep(0.82, 1.0, rho)), 0.0, 1.0);
      vec3 fetal = mix(lobe * 1.05, vec3(0.55, 0.22, 0.42), vessel * 0.6);
      // the cord insertion: a pearly knot
      float knot = 1.0 - smoothstep(0.05, 0.12, rho);
      fetal = mix(fetal, vec3(0.9, 0.86, 0.9), knot * 0.8);
      diffuseColor.rgb = mix(lobe * 0.9, fetal, vPolar.z);
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);
      diffuseColor.a *= mix(0.82, 1.0, fres);`,
    fragmentEmissive: /* glsl */ `
      totalEmissiveRadiance += diffuseColor.rgb * (0.16 + 0.22 * (1.0 - fres));
      totalEmissiveRadiance += ${glsl(gate)} * 0.18 * fres * fres * vPolar.z;
      ${highlightGlow}`,
  })
}

/** The cord: a soft, pearly, translucent coil with a faint spiral of one warm vein and two cooler arteries. */
export function createCordMaterial() {
  const uniforms = { uHighlight: { value: 0 }, uTime: { value: 0 }, uTwist: { value: 7 } }
  const rich = col(COLOR.bloodRich)
  const poor = col(COLOR.bloodPoor)
  const mat = new THREE.MeshStandardMaterial({ color: '#efe6ea', roughness: 0.3, metalness: 0, transparent: true })
  return patchMaterial(mat, {
    key: 'preg-cord',
    uniforms,
    vertexHead: 'varying vec2 vCord;',
    vertexBegin: 'vCord = uv;',
    fragmentHead: `${FRAG_COMMON}\nuniform float uTwist;\nvarying vec2 vCord;`,
    fragmentColor: /* glsl */ `
      float a = fract(vCord.y - vCord.x * uTwist);
      // the vessels lie inside the jelly: soft, wide, faint
      float vein = 1.0 - smoothstep(0.05, 0.22, abs(a - 0.5));
      float art = max(1.0 - smoothstep(0.03, 0.14, abs(fract(a + 0.33) - 0.5)), 1.0 - smoothstep(0.03, 0.14, abs(fract(a + 0.67) - 0.5)));
      vec3 jelly = vec3(0.97, 0.87, 0.84);
      diffuseColor.rgb = mix(jelly, ${glsl(rich)}, vein * 0.32);
      diffuseColor.rgb = mix(diffuseColor.rgb, ${glsl(poor)} * 1.3, art * 0.24);
      float fres = fresnelTerm(vNormal, normalize(vViewPosition), 1.0);
      diffuseColor.a *= mix(0.6, 0.95, fres);`,
    fragmentEmissive: /* glsl */ `
      totalEmissiveRadiance += vec3(1.0, 0.86, 0.8) * fres * fres * 0.4 + diffuseColor.rgb * 0.16;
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
