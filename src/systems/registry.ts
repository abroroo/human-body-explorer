import type { SystemId } from '../core/types'
import { circulatoryOrgans } from './circulatory/organs'
import { digestiveOrgans } from './digestive/organs'
import { helperOrgans } from './helpers/organs'
import { respiratoryOrgans } from './respiratory/organs'
import type { OrganDef, SystemDef } from './types'
import { urinaryOrgans } from './urinary/organs'

export const SYSTEMS: Record<SystemId, SystemDef> = {
  digestive: {
    id: 'digestive',
    name: { en: 'Digestive tract', ru: 'Пищеварительный тракт' },
    color: '#e59a7c',
    blurb: { en: 'Mouth to rectum', ru: 'От рта до прямой кишки' },
  },
  helpers: {
    id: 'helpers',
    name: { en: 'Liver & pancreas helpers', ru: 'Печень и поджелудочная' },
    color: '#a5523f',
    blurb: { en: 'Liver, gallbladder, pancreas', ru: 'Печень, желчный пузырь, поджелудочная' },
  },
  circulatory: {
    id: 'circulatory',
    name: { en: 'Circulatory', ru: 'Кровеносная система' },
    color: '#d23a3f',
    blurb: { en: 'Heart and main vessels', ru: 'Сердце и главные сосуды' },
  },
  respiratory: {
    id: 'respiratory',
    name: { en: 'Respiratory', ru: 'Дыхательная система' },
    color: '#e6a3b0',
    blurb: { en: 'Lungs and airways', ru: 'Лёгкие и дыхательные пути' },
  },
  urinary: {
    id: 'urinary',
    name: { en: 'Urinary', ru: 'Мочевыделительная' },
    color: '#d6b26a',
    blurb: { en: 'Kidneys to bladder', ru: 'От почек до мочевого пузыря' },
  },
}

export const ORGANS: OrganDef[] = [...digestiveOrgans, ...helperOrgans, ...circulatoryOrgans, ...respiratoryOrgans, ...urinaryOrgans]

export const ORGAN_BY_ID: Record<string, OrganDef> = Object.fromEntries(ORGANS.map((o) => [o.id, o]))

/** GLB node name -> organ id */
export const ORGAN_BY_MESH: Record<string, string> = Object.fromEntries(
  ORGANS.flatMap((o) => (o.meshes ?? []).map((m) => [m, o.id])),
)
