import type { GateFact, GateSubstanceId } from '../shared/types'
import { fact } from './claims'
import { SRC } from './sources'

/**
 * One sentence per substance dropped on the placental villus. Each caption matches the behaviour
 * workstream D animates from GATE_MECHANISM (shared/substances.ts). How each nutrient crosses
 * (carriers, active pumping, selective transport) is textbook placental physiology that no opened
 * ACOG, NHS, WHO or NIH page states, so those captions stay needsReview. Alcohol is the one real
 * risk here, stated plainly with the why.
 */
const MECHANISM_NOTE = (mechanism: string) =>
  `The mechanism (${mechanism}) is textbook placental physiology; no opened ACOG, NHS, WHO or NIH page states it, and NIH PMC/Bookshelf refused automated fetch. The rest of the sentence is checked.`

export const GATE_FACTS: Record<GateSubstanceId, GateFact> = {
  glucose: {
    substance: 'glucose',
    crosses: 'yes',
    caption: fact(
      'Glucose crosses easily, helped by carrier proteins, in a steady stream. It is the energy the baby uses to grow.',
      'Глюкоза проходит легко, ровным потоком, с помощью белков-переносчиков. Это энергия, на которой малыш растёт.',
      [SRC.mlpEatingRight],
      MECHANISM_NOTE('carrier-mediated, steady transfer'),
    ),
  },
  aminoAcids: {
    substance: 'aminoAcids',
    crosses: 'yes',
    caption: fact(
      "Amino acids are pumped across, so the baby's level ends up higher than yours. They are building blocks for new cells.",
      'Аминокислоты активно перекачиваются к малышу, и их уровень у него даже выше, чем у вас. Это строительный материал для новых клеток.',
      [SRC.mlpProtein],
      MECHANISM_NOTE('active transport, higher fetal than maternal level'),
    ),
  },
  iron: {
    substance: 'iron',
    crosses: 'yes',
    caption: fact(
      'The placenta actively pulls iron across to the baby, who uses it to make red blood cells.',
      'Плацента активно переносит железо к малышу, и из него образуются его эритроциты.',
      [SRC.nhsVitamins],
      MECHANISM_NOTE('active transfer of iron'),
    ),
  },
  dha: {
    substance: 'dha',
    crosses: 'yes',
    caption: fact(
      "DHA is picked out by special carriers and passed to the baby, where it helps the nervous system develop.",
      'Особые переносчики избирательно захватывают ДГК и передают малышу, где она помогает развиваться нервной системе.',
      [SRC.nhsFish],
      MECHANISM_NOTE('selective carriers for DHA'),
    ),
  },
  caffeine: {
    substance: 'caffeine',
    crosses: 'yes',
    caption: fact(
      "Caffeine crosses freely, and the baby's young liver clears it slowly. In pregnancy, the advice is no more than 200 mg a day.",
      'Кофеин проходит свободно, а незрелая печень малыша выводит его медленно. Во время беременности советуют не больше 200 мг кофеина в день.',
      [SRC.mlpCaffeine, SRC.nhsFoodsToAvoid, SRC.acogCaffeine],
      'The two sentences are stated side by side, not as cause and effect: the sources give the limit for other reasons (NHS: high intake linked to miscarriage and stillbirth). MedlinePlus confirms caffeine reaches the placenta and the limit, as does NHS; slow clearance by the baby\'s liver is standard pharmacology no opened page states. The ACOG answer is confirmed by the independent reviewer on 2026-12-17, not opened by the author. Regional: WHO\'s threshold is 300 mg a day.',
    ),
  },
  alcohol: {
    substance: 'alcohol',
    crosses: 'yes',
    caption: fact(
      'Alcohol passes freely to the baby, whose liver cannot process it yet. No amount is known to be safe, so the safest choice is not to drink.',
      'Алкоголь свободно проходит к малышу, а его печень ещё не может его перерабатывать. Безопасная доза алкоголя не установлена, поэтому лучше не пить совсем.',
      [SRC.nhsAlcohol, SRC.niaaaFasd],
    ),
  },
}
