import type { GateFact, GateSubstanceId } from '../shared/types'

/** STUB (workstream E replaces it). One sentence per substance dropped on the placental villus. */
const fact = (substance: GateSubstanceId): GateFact => ({
  substance,
  crosses: 'yes',
  caption: { text: { en: `[stub] how ${substance} crosses`, ru: `[stub] как проходит ${substance}` }, sources: [], needsReview: true },
})

export const GATE_FACTS: Record<GateSubstanceId, GateFact> = {
  glucose: fact('glucose'),
  aminoAcids: fact('aminoAcids'),
  iron: fact('iron'),
  dha: fact('dha'),
  caffeine: fact('caffeine'),
  alcohol: fact('alcohol'),
}
