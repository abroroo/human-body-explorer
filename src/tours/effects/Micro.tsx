import { IntestineWall } from '../../micro/IntestineWall'
import { LiverLobule } from '../../micro/LiverLobule'
import { VilliField } from '../../micro/VilliField'
import { Villus } from '../../micro/Villus'
import type { EffectSpec } from '../types'
import type { EffectProps } from './index'

export interface MicroSpec extends EffectSpec {
  type: 'micro'
  scene: 'wall' | 'villi' | 'villus' | 'lobule'
  /** magnification shown in the on-screen badge, e.g. "×40" */
  mag?: string
  /** villus scene: which nutrient routes to animate */
  absorb?: ('blood' | 'fat')[]
  /** lobule scene: show nutrients, toxins and caffeine being processed */
  substances?: boolean
}

/** Shows one of the microscopic scenes (the step must also set `micro` to hide the body). */
export function Micro({ spec }: EffectProps<MicroSpec>) {
  if (spec.scene === 'wall') return <IntestineWall />
  if (spec.scene === 'villi') return <VilliField />
  if (spec.scene === 'lobule') return <LiverLobule substances={!!spec.substances} />
  return <Villus absorb={spec.absorb ?? []} />
}
