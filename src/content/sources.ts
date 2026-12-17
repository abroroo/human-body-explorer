import type { SourceRef } from '../shared/types'

/**
 * Every page the content cites, in one place, with how it was checked (2026-12-17).
 *
 * - 'opened': the page was fetched and read, and it supports the claims that cite it.
 * - 'reviewerConfirmed': the author's fetch was refused (acog.org answers 402), and the
 *   independent reviewer opened the page on 2026-12-17 and confirmed the wording the content
 *   relies on. Not opened by the author.
 * - 'searchExcerpt': the site refused automated fetching (NIH ODS fact sheets and one NHLBI page
 *   answer 403), so the wording was seen only in a search-engine excerpt of that exact page.
 *
 * A claim citing anything but an 'opened' page always has needsReview: true (content.test.ts):
 * needsReview: false means the author checked the claim against every page it cites.
 *
 * Content cites pages only through SRC, so the check status of every URL is known.
 */
export type SourceCheck = 'opened' | 'reviewerConfirmed' | 'searchExcerpt'

interface CatalogueEntry extends SourceRef {
  check: SourceCheck
}

function catalogue<K extends string>(entries: Record<K, CatalogueEntry>) {
  const refs = {} as Record<K, SourceRef>
  const checks: Record<string, SourceCheck> = {}
  for (const key in entries) {
    const { check, ...ref } = entries[key]
    refs[key] = ref
    checks[ref.url] = check
  }
  return { refs, checks }
}

const NHS_WEEKS = 'https://www.nhs.uk/best-start-in-life/pregnancy/week-by-week-guide-to-pregnancy'
const ODS = 'https://ods.od.nih.gov/factsheets'

const { refs, checks } = catalogue({
  // NHS: pregnancy guidance
  nhsFoodsToAvoid: { org: 'NHS', title: 'Foods to avoid in pregnancy', url: 'https://www.nhs.uk/pregnancy/keeping-well/foods-to-avoid/', check: 'opened' },
  nhsHealthyDiet: { org: 'NHS', title: 'Have a healthy diet in pregnancy', url: 'https://www.nhs.uk/pregnancy/keeping-well/have-a-healthy-diet/', check: 'opened' },
  nhsVitamins: { org: 'NHS', title: 'Pregnancy vitamins and supplements', url: 'https://www.nhs.uk/pregnancy/keeping-well/pregnancy-vitamins-and-supplements/', check: 'opened' },
  nhsAlcohol: { org: 'NHS', title: 'Drinking alcohol while pregnant', url: 'https://www.nhs.uk/pregnancy/keeping-well/drinking-alcohol-while-pregnant/', check: 'opened' },
  nhsMovements: { org: 'NHS', title: "Your baby's movements", url: 'https://www.nhs.uk/pregnancy/keeping-well/your-babys-movements/', check: 'opened' },
  nhsHeartburn: { org: 'NHS', title: 'Indigestion and heartburn in pregnancy', url: 'https://www.nhs.uk/pregnancy/related-conditions/common-symptoms/indigestion-and-heartburn/', check: 'opened' },
  nhsBackPain: { org: 'NHS', title: 'Back pain in pregnancy', url: 'https://www.nhs.uk/pregnancy/related-conditions/common-symptoms/back-pain/', check: 'opened' },
  nhsCommonProblems: { org: 'NHS', title: 'Common health problems in pregnancy', url: 'https://www.nhs.uk/pregnancy/common-symptoms/common-health-problems/', check: 'opened' },
  nhsGetHelp: { org: 'NHS', title: 'Pregnancy symptoms you need to get help for', url: 'https://www.nhs.uk/pregnancy/common-symptoms/pregnancy-symptoms-you-need-to-get-help-for/', check: 'opened' },
  nhsIodine: { org: 'NHS', title: 'Vitamins and minerals: iodine', url: 'https://www.nhs.uk/conditions/vitamins-and-minerals/iodine/', check: 'opened' },
  nhsFish: { org: 'NHS', title: 'Fish and shellfish', url: 'https://www.nhs.uk/live-well/eat-well/food-types/fish-and-shellfish-nutrition/', check: 'opened' },

  // NHS: week-by-week guide (Best Start in Life)
  nhsWeek5: { org: 'NHS', title: '5 weeks pregnant guide', url: `${NHS_WEEKS}/1st-trimester/week-5/`, check: 'opened' },
  nhsWeek6: { org: 'NHS', title: '6 weeks pregnant guide', url: `${NHS_WEEKS}/1st-trimester/week-6/`, check: 'opened' },
  nhsWeek8: { org: 'NHS', title: '8 weeks pregnant guide', url: `${NHS_WEEKS}/1st-trimester/week-8/`, check: 'opened' },
  nhsWeek11: { org: 'NHS', title: '11 weeks pregnant guide', url: `${NHS_WEEKS}/1st-trimester/week-11/`, check: 'opened' },
  nhsWeek12: { org: 'NHS', title: '12 weeks pregnant guide', url: `${NHS_WEEKS}/1st-trimester/week-12/`, check: 'opened' },
  nhsWeek14: { org: 'NHS', title: '14 weeks pregnant guide', url: `${NHS_WEEKS}/2nd-trimester/week-14/`, check: 'opened' },
  nhsWeek16: { org: 'NHS', title: '16 weeks pregnant guide', url: `${NHS_WEEKS}/2nd-trimester/week-16/`, check: 'opened' },
  nhsWeek20: { org: 'NHS', title: '20 weeks pregnant guide', url: `${NHS_WEEKS}/2nd-trimester/week-20/`, check: 'opened' },
  nhsWeek24: { org: 'NHS', title: '24 weeks pregnant guide', url: `${NHS_WEEKS}/2nd-trimester/week-24/`, check: 'opened' },
  nhsWeek28: { org: 'NHS', title: '28 weeks pregnant guide', url: `${NHS_WEEKS}/3rd-trimester/week-28/`, check: 'opened' },
  nhsWeek32: { org: 'NHS', title: '32 weeks pregnant guide', url: `${NHS_WEEKS}/3rd-trimester/week-32/`, check: 'opened' },
  nhsWeek40: { org: 'NHS', title: '40 weeks pregnant guide', url: `${NHS_WEEKS}/3rd-trimester/week-40/`, check: 'opened' },

  // NIH: MedlinePlus, NIDDK, NHLBI, NIAAA
  mlpFetalDevelopment: { org: 'NIH', title: 'MedlinePlus: Fetal development', url: 'https://medlineplus.gov/ency/article/002398.htm', check: 'opened' },
  mlpCommonSymptoms: { org: 'NIH', title: 'MedlinePlus: Common symptoms during pregnancy', url: 'https://medlineplus.gov/ency/patientinstructions/000583.htm', check: 'opened' },
  mlpEatingRight: { org: 'NIH', title: 'MedlinePlus: Eating right during pregnancy', url: 'https://medlineplus.gov/ency/patientinstructions/000584.htm', check: 'opened' },
  mlpProtein: { org: 'NIH', title: 'MedlinePlus: Protein in diet', url: 'https://medlineplus.gov/ency/article/002467.htm', check: 'opened' },
  mlpCalcium: { org: 'NIH', title: 'MedlinePlus: Calcium in diet', url: 'https://medlineplus.gov/ency/article/002412.htm', check: 'opened' },
  mlpIodine: { org: 'NIH', title: 'MedlinePlus: Iodine in diet', url: 'https://medlineplus.gov/ency/article/002421.htm', check: 'opened' },
  mlpFolate: { org: 'NIH', title: 'MedlinePlus: Folic acid in diet', url: 'https://medlineplus.gov/ency/article/002408.htm', check: 'opened' },
  mlpIron: { org: 'NIH', title: 'MedlinePlus: Iron in diet', url: 'https://medlineplus.gov/ency/article/002422.htm', check: 'opened' },
  mlpCaffeine: { org: 'NIH', title: 'MedlinePlus: Caffeine in the diet', url: 'https://medlineplus.gov/ency/article/002445.htm', check: 'opened' },
  mlpCeliac: { org: 'NIH', title: 'MedlinePlus: Celiac disease (villi of the small intestine)', url: 'https://medlineplus.gov/ency/article/000233.htm', check: 'opened' },
  mlpUterineArtery: { org: 'NIH', title: 'MedlinePlus: Uterine artery embolization (what the uterine arteries supply)', url: 'https://medlineplus.gov/ency/article/007384.htm', check: 'opened' },
  niddkThyroidPregnancy: { org: 'NIH', title: 'NIDDK: Thyroid disease and pregnancy', url: 'https://www.niddk.nih.gov/health-information/endocrine-diseases/pregnancy-thyroid-disease', check: 'opened' },
  niddkDigestion: { org: 'NIH', title: 'NIDDK: Your digestive system and how it works', url: 'https://www.niddk.nih.gov/health-information/digestive-diseases/digestive-system-how-it-works', check: 'opened' },
  nhlbiBloodFlow: { org: 'NIH', title: 'NHLBI: How blood flows through the heart', url: 'https://www.nhlbi.nih.gov/health/heart/blood-flow', check: 'opened' },
  nhlbiPregnancy: { org: 'NIH', title: 'NHLBI: Heart health and pregnancy', url: 'https://www.nhlbi.nih.gov/health-topics/education-and-awareness/heart-truth/listen-to-your-heart/heart-health-and-pregnancy', check: 'searchExcerpt' },
  niaaaFasd: { org: 'NIH', title: 'NIAAA: Understanding fetal alcohol spectrum disorders', url: 'https://www.niaaa.nih.gov/publications/brochures-and-fact-sheets/understanding-fetal-alcohol-spectrum-disorders', check: 'opened' },

  // WHO
  whoEuropeMaternalNutrition: {
    org: 'WHO',
    title: 'WHO Regional Office for Europe: Proper maternal nutrition during pregnancy planning and pregnancy (recommendations, the experience from Latvia), section 5.6.4 Iron',
    url: 'https://cdn.who.int/media/docs/librariesprovider2/country-sites/maternal-nutrition-eng.pdf?sfvrsn=5c6e02ee_2&download=true',
    check: 'opened',
  },

  // NIH Office of Dietary Supplements: food tables (fetch refused with 403)
  odsCholine: { org: 'NIH', title: 'NIH ODS: Choline fact sheet for health professionals', url: `${ODS}/Choline-HealthProfessional/`, check: 'searchExcerpt' },
  odsFolate: { org: 'NIH', title: 'NIH ODS: Folate fact sheet for health professionals', url: `${ODS}/Folate-HealthProfessional/`, check: 'searchExcerpt' },
  odsIron: { org: 'NIH', title: 'NIH ODS: Iron fact sheet for health professionals', url: `${ODS}/Iron-HealthProfessional/`, check: 'searchExcerpt' },
  odsCalcium: { org: 'NIH', title: 'NIH ODS: Calcium fact sheet for health professionals', url: `${ODS}/Calcium-HealthProfessional/`, check: 'searchExcerpt' },
  odsIodine: { org: 'NIH', title: 'NIH ODS: Iodine fact sheet for health professionals', url: `${ODS}/Iodine-HealthProfessional/`, check: 'searchExcerpt' },
  odsOmega3: { org: 'NIH', title: 'NIH ODS: Omega-3 fatty acids fact sheet for health professionals', url: `${ODS}/Omega3FattyAcids-HealthProfessional/`, check: 'searchExcerpt' },

  // ACOG (the author's fetch was refused with 402; the independent reviewer opened these)
  acogHealthyEating: { org: 'ACOG', title: 'Healthy eating during pregnancy (FAQ)', url: 'https://www.acog.org/womens-health/faqs/healthy-eating-during-pregnancy', check: 'reviewerConfirmed' },
  acogCaffeine: { org: 'ACOG', title: "How much coffee can I drink while I'm pregnant?", url: 'https://www.acog.org/womens-health/experts-and-stories/ask-acog/how-much-coffee-can-i-drink-while-pregnant', check: 'reviewerConfirmed' },
  acogFetalGrowth: { org: 'ACOG', title: 'Changes during pregnancy (infographic)', url: 'https://www.acog.org/womens-health/infographics/changes-during-pregnancy', check: 'reviewerConfirmed' },
})

/** Cited pages by key. Content cites through these so every URL has a known check status. */
export const SRC = refs

/** How each cited URL was checked; see SourceCheck. */
export const SOURCE_CHECK: Readonly<Record<string, SourceCheck>> = checks
