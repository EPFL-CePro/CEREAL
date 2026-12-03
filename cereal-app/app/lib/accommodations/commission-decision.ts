/* Reads the accommodations of a student from the text of the commission
decision (column "Détails décision commission" of the BO file).

Only the measures needed to organise a written exam are read: extra time,
breaks compensated at the end of the exam (up to a cap) and the tablet. Every
other measure is ignored. When the text talks about time or about a tablet in a
way that is not recognised, the whole result is "unknown": a person of the SAE
then has to read the decision and enter the accommodations by hand. */

export const THIRD_TIME_PERCENT = 33.33

export type Accommodations = {
  extraTimePercent: number | null // Extra time for written exams
  breaksCapPercent: number | null // Breaks compensated at the end, up to this % of the exam
  tablet: boolean
  validUntil: string | null // YYYY-MM-DD, null when the text gives no end date
}

export type CommissionDecisionAnalysis =
  { status: "known"; accommodations: Accommodations } | { status: "unknown" }

export const NO_ACCOMMODATIONS: Accommodations = {
  extraTimePercent: null,
  breaksCapPercent: null,
  tablet: false,
  validUntil: null,
}

const FRENCH_MONTHS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
]

// "dans la limite du tiers temps", "ne pourra pas dépasser le tiers temps", "dans la limite de 20 %"
const THIRD_TIME_CAP =
  /(dans la limite d(u|'un) tiers[- ]temps|ne pourra pas dépasser le tiers[- ]temps)/
const PERCENT_CAP = /dans la limite de (\d+(?:[.,]\d+)?) ?%/

const EXTRA_TIME = /tiers[- ]temps supplémentaire pour les examens écrits/
const TABLET = /tablette ?: ?utilisation d'une tablette/
const VALID_UNTIL = /valable jusqu'au (1er|\d{1,2}) ([a-zéû]+) (\d{4})/

// Mentions of a break or of a time compensated during the exam
const BREAK =
  /(pause|sortir de la salle|compenser le temps|prendre le temps pour récupérer)/
// Breaks that are not given back at the end of the exam
const UNCOMPENSATED_BREAK = /décompté/

// Sentences that talk about time but give no right for a written exam
const IGNORED = [
  /ne concerne pas les projets/,
  /temps\/délai supplémentaire n'est pas autorisé/,
  /il n'y aura pas de compensation de temps/,
  /sans délai/,
  /temps de passage allongé/, // Oral exams only
]

// Words that show a sentence may be about time or about a tablet
const TIME_OR_TABLET = /(temps|délai|durée|minute|%|tablette|ordinateur|ipad)/

function normalize(text: string): string {
  return text.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, " ").trim()
}

function splitSentences(text: string): string[] {
  return text
    .split(/\[br\]|(?<=[.!?»])\s/)
    .map((sentence) => sentence.trim())
    .filter(Boolean)
}

function toPercent(value: string): number {
  return Number(value.replace(",", "."))
}

// "20 juillet 2026" => "2026-07-20", null when the date is not valid
function parseFrenchDate(
  day: string,
  month: string,
  year: string,
): string | null {
  const monthIndex = FRENCH_MONTHS.indexOf(month)
  const dayNumber = day === "1er" ? 1 : Number(day)
  if (monthIndex === -1 || dayNumber < 1 || dayNumber > 31) return null

  const pad = (value: number) => String(value).padStart(2, "0")
  return `${year}-${pad(monthIndex + 1)}-${pad(dayNumber)}`
}

export function analyzeCommissionDecision(
  text: string,
): CommissionDecisionAnalysis {
  const accommodations: Accommodations = { ...NO_ACCOMMODATIONS }
  let hasBreaks = false

  for (const sentence of splitSentences(normalize(text))) {
    if (IGNORED.some((pattern) => pattern.test(sentence))) continue

    let recognised = false

    if (EXTRA_TIME.test(sentence)) {
      accommodations.extraTimePercent = THIRD_TIME_PERCENT
      recognised = true
    }

    if (TABLET.test(sentence)) {
      accommodations.tablet = true
      recognised = true
    }

    const validUntil = VALID_UNTIL.exec(sentence)
    if (validUntil) {
      accommodations.validUntil = parseFrenchDate(
        validUntil[1],
        validUntil[2],
        validUntil[3],
      )
      if (!accommodations.validUntil) return { status: "unknown" }
      recognised = true
    } else if (sentence.includes("valable")) {
      return { status: "unknown" }
    }

    if (UNCOMPENSATED_BREAK.test(sentence)) return { status: "unknown" }

    if (BREAK.test(sentence)) {
      hasBreaks = true
      recognised = true
    }

    // The cap can be given in the sentence of the break or in its own sentence
    const percentCap = PERCENT_CAP.exec(sentence)
    if (THIRD_TIME_CAP.test(sentence) || percentCap) {
      const cap = percentCap ? toPercent(percentCap[1]) : THIRD_TIME_PERCENT
      if (
        accommodations.breaksCapPercent !== null &&
        accommodations.breaksCapPercent !== cap
      ) {
        return { status: "unknown" }
      }
      accommodations.breaksCapPercent = cap
      recognised = true
    }

    if (!recognised && TIME_OR_TABLET.test(sentence)) {
      return { status: "unknown" }
    }
  }

  // A break with no cap: we cannot know how much time to give back
  if (hasBreaks && accommodations.breaksCapPercent === null) {
    return { status: "unknown" }
  }
  // A cap alone (ex: "the extra time cannot exceed a third") gives no break
  if (!hasBreaks) accommodations.breaksCapPercent = null

  return { status: "known", accommodations }
}

/* The different decisions of a student. The BO file has one row per student
and exam, so the same decision is usually repeated: empty cells are dropped,
and texts that differ only by spaces or apostrophes count as one. */
export function getDistinctDecisions(texts: (string | null)[]): string[] {
  const decisions = new Map<string, string>()

  for (const text of texts) {
    const key = normalize(text ?? "")
    if (key && !decisions.has(key)) decisions.set(key, (text ?? "").trim())
  }

  return [...decisions.values()]
}

/* Accommodations of a student from all the decisions of the BO file. Several
different decisions cannot be merged safely: the result is then unknown. */
export function analyzeStudentDecisions(
  texts: (string | null)[],
): CommissionDecisionAnalysis {
  const decisions = getDistinctDecisions(texts)

  if (decisions.length === 0) {
    return { status: "known", accommodations: { ...NO_ACCOMMODATIONS } }
  }
  if (decisions.length > 1) return { status: "unknown" }

  return analyzeCommissionDecision(decisions[0])
}

export function hasAccommodations(accommodations: Accommodations): boolean {
  return (
    accommodations.extraTimePercent !== null ||
    accommodations.breaksCapPercent !== null ||
    accommodations.tablet
  )
}

/* Accommodations shown to the student when registering: only rights that are
known for sure and still valid today. An unknown analysis is never shown: the
SAE has to read the decision first. today is a YYYY-MM-DD date. */
export function getStudentAccommodationsToShow(
  analysis: CommissionDecisionAnalysis | null,
  today: string,
): Accommodations | null {
  if (analysis?.status !== "known") return null

  const { accommodations } = analysis
  if (!hasAccommodations(accommodations)) return null
  if (accommodations.validUntil !== null && accommodations.validUntil < today) {
    return null
  }

  return accommodations
}
