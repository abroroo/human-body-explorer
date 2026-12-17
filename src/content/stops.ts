import type { JourneyStopId, StopContent } from '../shared/types'
import { fact } from './claims'
import { SRC } from './sources'

/**
 * Title and one sentence per meal-journey stop, in route order. Captions hold for every food,
 * including coffee, so they speak of "what you absorbed" rather than "nutrients" where caffeine
 * would make that untrue. Fats, DHA and vitamin D leave the gut through the lymph, not the portal
 * vein (NIDDK); the villi and portal captions say so.
 *
 * `early` is used before week 12, while the placenta is still taking over from the yolk sac and its
 * maternal blood supply is still being set up: on the uterine artery, the placenta and the cord, so
 * the early story stays consistent from one stop to the next.
 */

const EARLY_PLACENTA_NOTE =
  'Simplified for a lay reader. NHS week pages say the placenta is getting ready at 8 weeks and has likely taken over from the yolk sac by 12. Peer-reviewed work (on NIH PMC, which refused automated fetch) puts the start of maternal blood flow into the placenta at about 10 to 12 weeks, with early nutrition mostly from uterine gland secretions.'

export const JOURNEY_STOPS: Record<JourneyStopId, StopContent> = {
  mouth: {
    id: 'mouth',
    title: { en: 'Mouth', ru: 'Рот' },
    caption: fact(
      'Chewing breaks food into smaller pieces, and an enzyme in saliva starts breaking down starches.',
      'Жевание измельчает пищу, а фермент слюны начинает расщеплять крахмал.',
      [SRC.niddkDigestion],
    ),
  },
  stomach: {
    id: 'stomach',
    title: { en: 'Stomach', ru: 'Желудок' },
    caption: fact(
      'Stomach muscles mix food with digestive juices, then slowly empty it into the small intestine.',
      'Мышцы желудка перемешивают пищу с пищеварительными соками и понемногу передают её в тонкую кишку.',
      [SRC.niddkDigestion],
    ),
  },
  villi: {
    id: 'villi',
    title: { en: 'Gut villi', ru: 'Кишечные ворсинки' },
    caption: fact(
      'Tiny villi lining the small intestine absorb what was digested {fromFood}. Most goes into the blood; fats go into the lymph.',
      'Крошечные ворсинки тонкой кишки всасывают вещества {fromFood}. Почти все они уходят в кровь, а жиры — в лимфу.',
      [SRC.mlpCeliac, SRC.niddkDigestion],
    ),
  },
  portal: {
    id: 'portal',
    title: { en: 'Portal vein', ru: 'Воротная вена' },
    caption: fact(
      'Blood from the gut carries what you absorbed {fromFood} to the liver first. Fats skip this route and travel in the lymph.',
      'Кровь от кишечника сначала несёт вещества {fromFood} в печень. Жиры идут в обход, по лимфе.',
      [SRC.niddkDigestion],
    ),
  },
  liver: {
    id: 'liver',
    title: { en: 'Liver', ru: 'Печень' },
    caption: fact(
      'The liver stores, processes and sends out nutrients as your body needs them.',
      'Печень запасает, перерабатывает и отправляет дальше питательные вещества, когда они нужны организму.',
      [SRC.niddkDigestion],
    ),
  },
  heart: {
    id: 'heart',
    title: { en: 'Heart', ru: 'Сердце' },
    caption: fact(
      'Your heart pumps this blood out through the aorta, the large artery that carries blood to your whole body.',
      'Сердце выталкивает эту кровь в аорту, крупную артерию, по которой кровь расходится по всему телу.',
      [SRC.nhlbiBloodFlow],
    ),
  },
  uterineArtery: {
    id: 'uterineArtery',
    title: { en: 'Uterine artery', ru: 'Маточная артерия' },
    caption: fact(
      "The uterine arteries carry your blood to the womb. The placenta, attached to the womb's wall, fills with this blood.",
      'Маточные артерии несут вашу кровь к матке. Плацента, прикреплённая к её стенке, наполняется этой кровью.',
      [SRC.mlpUterineArtery, SRC.nhsWeek14],
    ),
    early: fact(
      'Your blood reaches the womb, but the placenta is still getting ready. Its full blood supply builds up toward week 12.',
      'Кровь поступает к матке, но плацента ещё только готовится. Полноценное кровоснабжение у неё налаживается ближе к 12-й неделе.',
      [SRC.nhsWeek8, SRC.nhsWeek12],
      EARLY_PLACENTA_NOTE,
    ),
  },
  placenta: {
    id: 'placenta',
    title: { en: 'Placenta', ru: 'Плацента' },
    caption: fact(
      "Your blood washes around the placenta's tiny villi. Much of what came {fromFood} crosses to the baby, but the two bloods never mix.",
      'Ваша кровь омывает крошечные ворсинки плаценты. Многое из того, что пришло {fromFood}, переходит к малышу, но ваша кровь и кровь малыша не смешиваются.',
      [SRC.nhsWeek14, SRC.nhsWeek8],
      'NHS confirms the bloods come into close contact but do not mix, and calls the placenta\'s growths "little branches". "Villi" is textbook anatomy no opened allowed page names.',
    ),
    early: fact(
      'The placenta is still growing into the wall of the womb. Until about week 12, the yolk sac helps feed the baby.',
      'Плацента ещё врастает в стенку матки. Примерно до 12-й недели питать малыша помогает желточный мешок.',
      [SRC.nhsWeek8, SRC.nhsWeek11, SRC.nhsWeek12],
      EARLY_PLACENTA_NOTE,
    ),
  },
  cord: {
    id: 'cord',
    title: { en: 'Umbilical cord', ru: 'Пуповина' },
    caption: fact(
      'The umbilical cord links the placenta to the baby and carries on what crossed over {fromFood}.',
      'Пуповина соединяет плаценту с малышом и несёт к нему то, что пришло {fromFood}.',
      [SRC.nhsWeek14],
    ),
    early: fact(
      "The umbilical cord forms from the baby's own blood vessels and carries what the baby needs from the placenta, which is still forming.",
      'Пуповина образуется из собственных кровеносных сосудов малыша и доставляет ему всё нужное от плаценты, которая ещё формируется.',
      [SRC.nhsWeek5, SRC.nhsWeek8, SRC.nhsWeek11],
      'Sourced (NHS main text): week 5 says a string of the baby\'s own blood vessels "will make up the umbilical cord", which "delivers everything it needs from the placenta", and that the placenta is "being created now"; week 8 says the placenta "is getting ready to provide nutrients and oxygen"; week 11 says it is "about to take over" from the yolk sac. Not sourced: when the cord is complete, so at weeks 4 to 5 of this band it is only starting to form.',
    ),
  },
  baby: {
    id: 'baby',
    title: { en: 'Baby', ru: 'Малыш' },
    caption: fact(
      "The baby's own heart pumps this blood around their body, to the parts that are growing.",
      'Собственное сердце малыша разносит эту кровь по телу, к органам, которые сейчас растут.',
      [SRC.mlpFetalDevelopment, SRC.nhsWeek14],
    ),
  },
}
