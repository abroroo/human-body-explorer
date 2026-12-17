import type { Vec3 } from '../core/types'

/**
 * Where the microscopic scenes of the absorption tour are drawn (scene units). They sit at a loop
 * of jejunum, so flying the camera there feels like zooming into the gut wall. Kept free of
 * rendering code so tour data files can import it.
 */
export const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

/** a loop of jejunum at the front of the coil (on the 'jejunum' centerline, u = 0.5) */
export const MICRO_AT: Vec3 = [0.29, -1.67, 0.55]
/** centre of the opened wall section */
export const WALL_AT = MICRO_AT
/** centre of the patch of villi (on the back wall of the opened section) */
export const VILLI_AT = add(MICRO_AT, [0, -0.32, -0.12])
/** base of the single, large villus */
export const VILLUS_AT = add(VILLI_AT, [0, -0.45, 0])

/** a liver lobule, drawn in front of the middle of the liver */
export const LOBULE_AT: Vec3 = [-0.45, -0.1, 0.6]
