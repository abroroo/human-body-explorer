import { tubeGeometry } from '../../core/geometry'
import type { ProceduralPart } from '../procedural'
import { hepaticVeins, imv, portalBranches, portalTrunk, smaExtension, smvBranches, smvTrunk } from './routes'

export function buildPortalVein(): ProceduralPart[] {
  return [
    { geometry: tubeGeometry(portalTrunk(), 14), color: '#7a58a8' },
    ...portalBranches().map((p) => ({ geometry: tubeGeometry(p, 10), color: '#7a58a8' })),
  ]
}

export function buildMesentericVeins(): ProceduralPart[] {
  return [
    { geometry: tubeGeometry(smvTrunk(), 12), color: '#8a64b4' },
    { geometry: tubeGeometry(imv(), 10), color: '#8a64b4' },
    ...smvBranches().map((b) => ({ geometry: tubeGeometry(b.path, 8), color: '#9270bb' })),
  ]
}

export function buildHepaticVeins(): ProceduralPart[] {
  return hepaticVeins().map((p) => ({ geometry: tubeGeometry(p, 10), color: '#5068b4' }))
}

export function buildGutArteryExtension(): ProceduralPart[] {
  return [{ geometry: tubeGeometry(smaExtension(), 10), color: '#d23a3f' }]
}
