import * as THREE from 'three'
import { line } from '../../core/centerlines'
import { Path3 } from '../../core/paths'
import type { Vec3 } from '../../core/types'

/**
 * Hand-placed control points (scene units) for vessels BodyParts3D v3 does not include.
 * Interior points of the liver were checked against its signed distance field
 * (see tools/build_assets.py output); the rest follow standard anatomy relative to the
 * BodyParts3D meshes (portal vein anterior to the IVC, SMV anterior to the duodenum, etc.).
 */
const memo = new Map<string, unknown>()
function once<T>(key: string, make: () => T): T {
  if (!memo.has(key)) memo.set(key, make())
  return memo.get(key) as T
}

const v = (p: THREE.Vector3): Vec3 => [p.x, p.y, p.z]

/** where the splenic vein meets the superior mesenteric vein, behind the neck of the pancreas */
export const confluence = () => once('confluence', () => line('splenicVein').end)

export const PORTA: Vec3 = [-0.3, -0.47, 0.22]

export const portalTrunk = () =>
  once('portalTrunk', () => Path3.spline([v(confluence()), [-0.18, -0.6, 0.2], PORTA, [-0.45, -0.38, 0.19]], [0.062, 0.058], 0.012))

/** intrahepatic branches of the portal vein (each starts at the porta / right branch) */
export const portalBranches = () =>
  once('portalBranches', () => [
    Path3.spline([[-0.45, -0.38, 0.19], [-0.62, -0.3, 0.1], [-0.86, -0.2, 0.0]], [0.045, 0.024], 0.012),
    Path3.spline([[-0.6, -0.31, 0.11], [-0.64, -0.1, 0.08], [-0.66, 0.1, 0.06]], [0.032, 0.018], 0.012),
    Path3.spline([[-0.6, -0.31, 0.11], [-0.67, -0.2, -0.1], [-0.7, -0.1, -0.3]], [0.032, 0.018], 0.012),
    Path3.spline([PORTA, [-0.28, -0.4, 0.36], [-0.06, -0.2, 0.44], [0.2, -0.04, 0.54]], [0.042, 0.02], 0.012),
    Path3.spline([[-0.31, -0.45, 0.25], [-0.36, -0.25, 0.33], [-0.36, -0.1, 0.36]], [0.03, 0.018], 0.012),
  ])

/** IVC point where the hepatic veins enter, just below the diaphragm */
export const IVC_JUNCTION: Vec3 = [-0.18, 0.35, 0.09]

export const hepaticVeins = () =>
  once('hepaticVeins', () => [
    Path3.spline([[-0.8, 0.04, -0.1], [-0.52, 0.2, -0.02], IVC_JUNCTION], [0.022, 0.05], 0.012),
    Path3.spline([[-0.36, -0.06, 0.3], [-0.3, 0.18, 0.2], [-0.19, 0.34, 0.11]], [0.02, 0.045], 0.012),
    Path3.spline([[0.1, 0.06, 0.36], [-0.04, 0.24, 0.22], [-0.17, 0.36, 0.11]], [0.02, 0.045], 0.012),
  ])

/** superior mesenteric vein: from the ileocecal region up the root of the mesentery to the confluence */
export const smvTrunk = () =>
  once('smvTrunk', () =>
    Path3.spline(
      [[-0.66, -2.08, 0.26], [-0.42, -1.72, 0.34], [-0.16, -1.32, 0.41], [-0.01, -1.04, 0.38], [-0.03, -0.88, 0.22], v(confluence())],
      [0.03, 0.05],
      0.012,
    ),
  )

/** jejunal and ileal veins: gently curving, tapering branches from the loops back to the SMV trunk */
export const smvBranches = () =>
  once('smvBranches', () => {
    const trunk = smvTrunk()
    const out: { path: Path3; from: 'jejunum' | 'ileum'; u: number; tu: number }[] = []
    const d = new THREE.Vector3()
    const side = new THREE.Vector3()
    const back = new THREE.Vector3(0, 0, -1)
    let k = 0
    for (const [name, count] of [['jejunum', 6], ['ileum', 8]] as const) {
      const si = line(name)
      for (let i = 0; i < count; i++, k++) {
        const u = (i + 0.5) / count
        const a = si.at(u, new THREE.Vector3())
        const tu = Math.round(Math.min(0.88, trunk.nearestU(a)) * 50) / 50
        const b = trunk.at(tu, new THREE.Vector3())
        d.subVectors(b, a)
        const len = d.length()
        side.crossVectors(d, back).normalize().multiplyScalar(len * 0.12 * (k % 2 ? 1 : -1))
        // veins dip back toward the root of the mesentery, bowing slightly to one side
        const p1 = a.clone().addScaledVector(d, 0.3).add(side).addScaledVector(back, 0.07)
        const p2 = a.clone().addScaledVector(d, 0.68).addScaledVector(side, 0.45).addScaledVector(back, 0.1)
        out.push({ path: Path3.spline([a, p1, p2, b], [0.007, 0.017], 0.012, 0.5), from: name, u, tu })
      }
    }
    return out
  })

/** inferior mesenteric vein: descending/sigmoid colon -> splenic vein */
export const imv = () =>
  once('imv', () => {
    const sv = line('splenicVein')
    const join = sv.at(sv.nearestU(new THREE.Vector3(0.18, -0.74, 0.02)), new THREE.Vector3())
    return Path3.spline([[0.52, -2.2, 0.12], [0.44, -1.75, 0.04], [0.33, -1.25, -0.0], [0.22, -0.9, 0.02], v(join)], [0.016, 0.028], 0.012)
  })

/** superior mesenteric artery beyond the short BodyParts3D stub, mirroring the SMV */
export const smaExtension = () =>
  once('smaExt', () => {
    const stub = line('smaStub')
    return Path3.spline([v(stub.end), [0.06, -1.2, 0.44], [-0.12, -1.5, 0.42], [-0.38, -1.8, 0.36]], [0.03, 0.018], 0.012)
  })

// ---------------------------------------------------------------------------------------------
// paths through the heart chambers (heart mesh is the BodyParts3D myocardial wall)
// ---------------------------------------------------------------------------------------------
export const RA: Vec3 = [-0.2, 0.86, 0.12]
export const RV: Vec3 = [0.12, 0.62, 0.48]
export const LA: Vec3 = [0.12, 1.0, -0.2]
export const LV: Vec3 = [0.42, 0.6, 0.18]

/** superior vena cava end -> right atrium */
export const svcToRA = () => once('svcToRA', () => Path3.spline([v(line('svc').end), [-0.18, 1.2, 0.09], RA], 0.06, 0.012))
/** inferior vena cava end -> right atrium */
export const ivcToRA = () => once('ivcToRA', () => Path3.spline([v(line('ivc').end), [-0.19, 0.62, 0.08], RA], 0.06, 0.012))

/** right atrium -> tricuspid -> right ventricle -> outflow -> pulmonary trunk */
export const rightHeart = () =>
  once('rightHeart', () => {
    const root = line('pulmArtery0').start
    return Path3.spline([RA, [-0.06, 0.72, 0.3], RV, [0.3, 0.84, 0.54], v(root)], 0.07, 0.012)
  })

/** left atrium -> mitral -> left ventricle (toward apex) -> outflow -> aortic root */
export const leftHeart = () =>
  once('leftHeart', () => {
    const root = line('aortaToRightIliac').start
    return Path3.spline([LA, [0.27, 0.84, -0.02], LV, [0.36, 0.72, 0.12], [0.18, 0.96, 0.12], v(root)], 0.07, 0.012)
  })

/** pulmonary vein ending -> left atrium */
export const pvToLA = (i: number) =>
  once(`pvToLA${i}`, () => {
    const pv = line(`pulmVein${i}`)
    return Path3.spline([v(pv.end), pv.end.clone().lerp(new THREE.Vector3(...LA), 0.5), LA], 0.04, 0.012)
  })
