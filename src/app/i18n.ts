import { tr, type L10n, type Lang } from '../core/types'
import { typeset } from '../design/typeset'
import type { BodyRegion } from '../shared/types'

/**
 * Workstream A's UI strings (namespace "app"). Every entry has both languages; Russian is written,
 * not translated word for word. Medical sentences are not here: they come from src/content (E).
 * Placeholders in braces ({n}, {date}) are filled with fmt().
 */
export const APP_UI = {
  appName: { en: 'Inside Nine', ru: 'Inside Nine' },
  close: { en: 'Close', ru: 'Закрыть' },
  back: { en: 'Back', ru: 'Назад' },
  cancel: { en: 'Cancel', ru: 'Отмена' },
  continue: { en: 'Continue', ru: 'Продолжить' },
  settings: { en: 'Settings', ru: 'Настройки' },
  language: { en: 'Language', ru: 'Язык' },
  newDot: { en: 'New', ru: 'Новое' },

  // first run: the plate
  plateTitle: { en: 'Pick something you ate today', ru: 'Выберите, что вы сегодня ели' },
  plateCaption: { en: 'Then watch where it goes.', ru: 'И посмотрите, куда оно отправится.' },
  plateLabel: { en: 'Five foods on a plate', ru: 'Пять блюд на тарелке' },
  preparing: { en: 'Preparing the body', ru: 'Готовим тело' },
  startsSoon: { en: 'Starts as soon as the body is ready', ru: 'Начнём, как только тело будет готово' },

  // the journey bar
  pause: { en: 'Pause', ru: 'Пауза' },
  play: { en: 'Play', ru: 'Продолжить' },
  replay: { en: 'Watch again', ru: 'Ещё раз' },
  done: { en: 'Done', ru: 'Готово' },
  nextYourWeek: { en: 'Next: your week', ru: 'Дальше: ваш срок' },
  stops: { en: 'Stops of the journey', ru: 'Остановки пути' },
  stopOf: { en: '{n} of {total}', ru: '{n} из {total}' },
  whatCrosses: { en: 'What crosses the placenta?', ru: 'Что проходит через плаценту?' },
  closeJourney: { en: 'Close the journey', ru: 'Закрыть путь' },
  followGuide: { en: 'Follow the guide', ru: 'Следовать за гидом' },
  playback: { en: 'Playback', ru: 'Воспроизведение' },
  bodyType: { en: 'Body type', ru: 'Тип тела' },
  labels: { en: 'Labels', ru: 'Подписи' },
  setWeek: { en: 'Set your week', ru: 'Указать срок' },
  changeWeek: { en: 'Change your week', ru: 'Изменить срок' },
  howTheBodyWorks: { en: 'How the body works', ru: 'Как работает тело' },
  toursCount: { en: '{n} tours to watch, and the systems to show', ru: '{n} обзоров и системы органов' },
  allSystems: { en: 'All systems', ru: 'Все системы' },
  moreAbout: { en: 'More about this', ru: 'Подробнее' },
  aboutOrgan: { en: 'About', ru: 'Об органе' },
  closeWeek: { en: 'Close', ru: 'Закрыть' },
  typeBody: { en: 'Body', ru: 'Тело' },
  typePregnancy: { en: 'Pregnancy', ru: 'Беременность' },
  howItWorks: { en: 'Watch how it works', ru: 'Посмотрите, как это работает' },
  tapAnOrgan: { en: 'Turn the body, or tap any organ to learn about it.', ru: 'Поворачивайте тело или нажмите на любой орган, чтобы узнать о нём.' },
  showAlone: { en: 'Show it alone', ru: 'Показать отдельно' },
  prevStop: { en: 'Previous stop', ru: 'Предыдущая остановка' },
  nextStop: { en: 'Next stop', ru: 'Следующая остановка' },
  speedIs: { en: 'Speed {s}, change', ru: 'Скорость {s}, изменить' },
  notToScale: { en: 'not to scale', ru: 'не в масштабе' },

  // first run: drag to now
  weekTitle: { en: 'Drag to where you are now', ru: 'Проведите пальцем до своего срока' },
  weekCaption: { en: 'The baby grows under your finger.', ru: 'Малыш растёт под вашим пальцем.' },
  weekSlider: { en: 'Week of pregnancy', ru: 'Неделя беременности' },
  weekN: { en: 'Week {n}', ru: '{n}-я неделя' },
  weekNDay: { en: 'Week {n}, day {d}', ru: '{n}-я неделя, день {d}' },
  dueAround: { en: 'Due around {date}', ru: 'Роды около {date}' },
  dragAgain: { en: 'Not quite? Drag again.', ru: 'Не совсем так? Перетащите ещё раз.' },
  typeInstead: { en: 'Type a due date', ru: 'Ввести дату родов' },
  notPregnant: { en: "I'm not pregnant", ru: 'Я не беременна' },
  dueDate: { en: 'Due date', ru: 'Дата родов' },
  useDate: { en: 'Use this date', ru: 'Готово' },
  notADate: { en: 'Not a full date yet.', ru: 'Пока это не полная дата.' },
  notPlausible: {
    en: "That date is outside a pregnancy's range. Check the year?",
    ru: 'Эта дата не подходит для текущей беременности. Проверьте год?',
  },
  typedPreview: { en: "That's week {n} today.", ru: 'Сегодня это {n}-я неделя.' },

  // home
  trimester1: { en: 'First trimester', ru: 'Первый триместр' },
  trimester2: { en: 'Second trimester', ru: 'Второй триместр' },
  trimester3: { en: 'Third trimester', ru: 'Третий триместр' },
  dayOf: { en: 'Day {d}', ru: 'День {d}' },
  youAreAt: { en: "You're in week {n}", ru: 'У вас {n}-я неделя' },
  backToNow: { en: 'Back to now', ru: 'К сегодняшней' },
  guest: { en: 'Exploring the weeks', ru: 'Просто смотрю недели' },
  paused: { en: 'Week content is paused', ru: 'Недельные материалы на паузе' },
  pausedBody: {
    en: 'Nothing about the baby will show until you turn it back on. Your data stays on this phone.',
    ru: 'Ничего о малыше не появится, пока вы не включите это снова. Данные остаются на этом телефоне.',
  },
  resume: { en: 'Turn week content back on', ru: 'Снова включить недельные материалы' },
  baby: { en: 'Baby', ru: 'Малыш' },
  yourBody: { en: 'Your body', ru: 'Ваше тело' },
  plate: { en: 'Plate', ru: 'Тарелка' },
  somethingWrong: { en: 'Something feels wrong?', ru: 'Что-то беспокоит?' },
  babyHotspot: { en: 'The baby, week {n}', ru: 'Малыш, {n}-я неделя' },
  weekRuler: { en: 'The 40 weeks', ru: '40 недель' },

  // the baby card
  babyEyebrow: { en: 'Week {n} · your baby', ru: '{n}-я неделя · ваш малыш' },
  babyEyebrowGuest: { en: 'Week {n} · the baby', ru: '{n}-я неделя · малыш' },
  sizeCm: { en: 'About {cm} cm, {measure}', ru: 'Около {cm} см, {measure}' },
  sizeG: { en: '{g} g', ru: '{g} г' },
  headToBottom: { en: 'head to bottom', ru: 'от макушки до копчика' },
  headToHeel: { en: 'head to heel', ru: 'от макушки до пяток' },
  actualSize: { en: 'Actual size on your screen', ru: 'В натуральную величину' },
  nextToHand: { en: 'Next to an adult hand', ru: 'Рядом с ладонью взрослого' },

  // the plate card
  plateCardTitle: { en: 'Follow a meal to the baby', ru: 'Проследите путь еды к малышу' },

  // the body card
  bodyTitle: { en: 'Where do you feel it?', ru: 'Где вы это чувствуете?' },
  bodyHint: { en: 'Tap the body, or pick a place.', ru: 'Коснитесь тела или выберите место.' },
  regionEmpty: { en: 'Nothing for this place yet.', ru: 'Для этого места пока ничего нет.' },
  whenToCall: { en: 'When to call', ru: 'Когда звонить' },

  // red flags
  safetyTitle: { en: 'If something feels wrong', ru: 'Если что-то не так' },

  // settings
  weekContent: { en: 'Week content', ru: 'Недельные материалы' },
  pauseWeekContent: { en: 'Pause week content', ru: 'Поставить на паузу' },
  pauseHint: {
    en: 'Hides the weekly baby updates, for any reason. Your data stays.',
    ru: 'Скрывает еженедельные новости о малыше, по любой причине. Данные сохранятся.',
  },
  soundAndVibration: { en: 'Sound and vibration', ru: 'Звук и вибрация' },
  yourData: { en: 'Your data', ru: 'Ваши данные' },
  privacy: {
    en: 'Your pregnancy stays on this phone. No account, no tracking.',
    ru: 'Ваша беременность остаётся на этом телефоне. Без аккаунта и слежки.',
  },
  notPersistent: {
    en: "This browser doesn't keep data between visits, so your week resets when you close it.",
    ru: 'Этот браузер не хранит данные между визитами: срок сбросится, когда вы его закроете.',
  },
  exportData: { en: 'Export my data', ru: 'Скачать мои данные' },
  deleteEverything: { en: 'Delete everything', ru: 'Удалить всё' },
  deleteConfirm: {
    en: 'Delete everything on this device and start again? This cannot be undone.',
    ru: 'Удалить всё с этого устройства и начать заново? Отменить будет нельзя.',
  },
  deleteYes: { en: 'Delete', ru: 'Удалить' },
  about: { en: 'About', ru: 'О приложении' },
  sources: { en: 'Sources', ru: 'Источники' },
  noSources: { en: 'Sources are added with each fact.', ru: 'Источники добавляются к каждому факту.' },
  model: { en: '3D model', ru: '3D-модель' },

  // loading and errors
  loadError: { en: "The body couldn't load.", ru: 'Не удалось загрузить тело.' },
  offline: {
    en: "You're offline. Connect once to download the body; after that it works offline.",
    ru: 'Нет сети. Подключитесь один раз, чтобы загрузить тело, — дальше всё работает без интернета.',
  },
  tryAgain: { en: 'Try again', ru: 'Попробовать снова' },

  // app updates (PWA)
  updateReady: { en: 'A new version is ready.', ru: 'Готова новая версия.' },
  update: { en: 'Update', ru: 'Обновить' },
} satisfies Record<string, L10n>

export const REGION_NAME: Record<BodyRegion, L10n> = {
  chest: { en: 'Chest', ru: 'Грудь' },
  belly: { en: 'Belly', ru: 'Живот' },
  back: { en: 'Back', ru: 'Спина' },
  bladder: { en: 'Bladder', ru: 'Мочевой пузырь' },
}

/** How to type a date in the user's order (see derive.ts dateOrder). */
export const DATE_PLACEHOLDER: Record<'dmy' | 'mdy' | 'ymd', L10n> = {
  dmy: { en: 'DD / MM / YYYY', ru: 'ДД.ММ.ГГГГ' },
  mdy: { en: 'MM / DD / YYYY', ru: 'ММ.ДД.ГГГГ' },
  ymd: { en: 'YYYY-MM-DD', ru: 'ГГГГ-ММ-ДД' },
}

export const TRIMESTER: Record<1 | 2 | 3, L10n> = { 1: APP_UI.trimester1, 2: APP_UI.trimester2, 3: APP_UI.trimester3 }

/** Fills {placeholders}. */
export const fmt = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

/**
 * Copy as it is shown: translated, placeholders filled, then typeset (a number stays with its word,
 * "20-я неделя"; Russian short words stay with the next one). Non-breaking spaces only, so what a
 * screen reader reads does not change.
 */
export const t = (text: L10n, lang: Lang, vars?: Record<string, string | number>) =>
  typeset(vars ? fmt(tr(text, lang), vars) : tr(text, lang), lang)
