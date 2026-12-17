import {
  type CommissionDecisionAnalysis,
  hasAccommodations,
} from "@/areas/deferred-exams/shared/utils/commission-decision"

/* What the staff (SAC, SAE, admin) sees about the accommodations of a student
for one deferred exam.

The decision entered by the SAE always wins over the analysis of the BO file.
Without it, the analysis of the BO file is used, unless it cannot be trusted:
it is then "to review", and a person of the SAE has to read the decision.

Rights with an end date are checked against the date of the deferred exam.
That date is unknown until the exam is planned in a deferred session: such
rights are then "to review", since they may end before the exam. */

// Decision entered by the SAE, stored on the absence
export type SaeDecision = {
  reviewedAt: Date | null // null while the SAE has not reviewed the absence
  extraTimePercent: number | null
  breaksCapPercent: number | null
}

// The decision of the SAE with who entered it (sciper)
export type StoredSaeDecision = SaeDecision & { reviewedBy: number | null }

// Columns of exam_student_absence holding the decision of the SAE
export type SaeDecisionColumns = {
  sae_reviewed_at: Date | null
  sae_reviewed_by: number | null
  sae_extra_time_percent: DecimalValue | null
  sae_breaks_cap_percent: DecimalValue | null
}

// Prisma Decimal, read through its text to keep the 2 decimals
type DecimalValue = { toString(): string }

function toPercent(value: DecimalValue | null): number | null {
  return value === null ? null : Number(value.toString())
}

export function toSaeDecision(absence: SaeDecisionColumns): StoredSaeDecision {
  return {
    reviewedAt: absence.sae_reviewed_at,
    reviewedBy: absence.sae_reviewed_by,
    extraTimePercent: toPercent(absence.sae_extra_time_percent),
    breaksCapPercent: toPercent(absence.sae_breaks_cap_percent),
  }
}

export type AccommodationDisplay =
  | { status: "to_review" }
  | {
      status: "reviewed"
      source: "bo" | "sae" // "bo": found by the analyzer, "sae": entered by the SAE
      extraTimePercent: number | null
      breaksCapPercent: number | null
      tablet: boolean // The student asked for a tablet for this exam
      badges: string[] // "+33%", "Breaks ≤33%", "Tablet"
    }

export type AccommodationDisplayInput = {
  analysis: CommissionDecisionAnalysis | null // null when no BO file is uploaded
  saeDecision: SaeDecision
  tabletRequested: boolean | null // Answer of the student for this exam
  deferredExamDate: string | null // YYYY-MM-DD, null while the exam is not planned
}

// 33.33 => "33": the exact value is shown in the details
function formatBadgePercent(value: number): string {
  return `${Math.round(value)}%`
}

function getBadges(
  extraTimePercent: number | null,
  breaksCapPercent: number | null,
  tablet: boolean,
): string[] {
  const badges: string[] = []
  if (extraTimePercent !== null) {
    badges.push(`+${formatBadgePercent(extraTimePercent)}`)
  }
  if (breaksCapPercent !== null) {
    badges.push(`Breaks ≤${formatBadgePercent(breaksCapPercent)}`)
  }
  if (tablet) badges.push("Tablet")
  return badges
}

export function getAccommodationDisplay({
  analysis,
  saeDecision,
  tabletRequested,
  deferredExamDate,
}: AccommodationDisplayInput): AccommodationDisplay {
  const tablet = tabletRequested === true

  if (saeDecision.reviewedAt !== null) {
    const { extraTimePercent, breaksCapPercent } = saeDecision
    return {
      status: "reviewed",
      source: "sae",
      extraTimePercent,
      breaksCapPercent,
      tablet,
      badges: getBadges(extraTimePercent, breaksCapPercent, tablet),
    }
  }

  if (analysis?.status !== "known") return { status: "to_review" }

  const { accommodations } = analysis
  const { validUntil } = accommodations
  const mayEndBeforeExam =
    validUntil !== null &&
    (deferredExamDate === null || validUntil < deferredExamDate)
  if (mayEndBeforeExam && hasAccommodations(accommodations)) {
    return { status: "to_review" }
  }

  const { extraTimePercent, breaksCapPercent } = accommodations
  return {
    status: "reviewed",
    source: "bo",
    extraTimePercent,
    breaksCapPercent,
    tablet,
    badges: getBadges(extraTimePercent, breaksCapPercent, tablet),
  }
}

/* Whether accommodations must be organised for the student at this exam: some
are known, or they are still to review. Those students come first in the
lists of the exam (export of the day, email to the teachers). */
export function hasAccommodationsToOrganise(
  display: AccommodationDisplay,
): boolean {
  return display.status === "to_review" || display.badges.length > 0
}
