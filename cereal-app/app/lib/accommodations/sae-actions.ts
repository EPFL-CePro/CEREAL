"use server"

import {
  analyzeStudentDecisions,
  type CommissionDecisionAnalysis,
  getDistinctDecisions,
} from "@/app/lib/accommodations/commission-decision"
import {
  type AccommodationDisplay,
  getAccommodationDisplay,
  type SaeDecision,
} from "@/app/lib/accommodations/display"
import { analyzeStudentBORows } from "@/app/lib/accommodations/student-accommodations"
import { requirePermission } from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import {
  getBOFileDecisionsBySciper,
  getBOFileRowsForSciper,
} from "@/app/lib/files/deferred-exams-files"
import { prisma } from "@/app/lib/prisma"

export type RegistrationAccommodations = {
  id: number
  exam_code: string
  exam_name: string
  exam_date: Date // Date of the ordinary exam the student missed
  tablet_requested: boolean | null
  deferredExamDate: string | null // YYYY-MM-DD, null while the exam is not planned
  display: AccommodationDisplay
}

export type AbsenceAccommodations = {
  absenceId: number
  decisions: string[] | null // Texts of the commission, null when no BO file
  analysis: CommissionDecisionAnalysis | null // null when no BO file
  saeDecision: SaeDecision & { reviewedBy: number | null }
  registrations: RegistrationAccommodations[]
}

export type SaeAccommodationsInput = {
  extraTimePercent: number | null // null: no extra time
  breaksCapPercent: number | null // null: no compensated breaks
  tablets: { registrationId: number; tabletRequested: boolean }[]
}

/* Date of each exam code in the active deferred session, as on the page
/deferred-session. An exam planned several times gets its last date: the
rights must still be valid on that day. */
async function getPlannedDeferredExamDates(
  examCodes: string[],
): Promise<Map<string, string>> {
  const exams = await prisma.deferred_session_exam.findMany({
    where: {
      exam_code: { in: examCodes },
      day: { session: { is_active: true } },
    },
    select: { exam_code: true, day: { select: { date: true } } },
  })

  const dates = new Map<string, string>()
  for (const { exam_code: code, day } of exams) {
    const date = formatDateOnlyValue(day.date)
    const known = dates.get(code)
    if (!known || date > known) dates.set(code, date)
  }
  return dates
}

/* Everything the SAE needs to check the accommodations of an absence. Not
open to the SAC: it only checks the medical certificate. */
export async function getAbsenceAccommodations(
  absenceId: number,
): Promise<AbsenceAccommodations> {
  await requirePermission(Permission.SAE)
  if (!Number.isInteger(absenceId)) throw new Error("Invalid absence")

  const absence = await prisma.exam_student_absence.findUnique({
    where: { id: absenceId },
    include: { deferred_exam_registration: { orderBy: { exam_date: "asc" } } },
  })
  if (!absence) throw new Error("Absence not found")

  // The BO file is read once: rows for the analysis, decisions for the texts
  const rows = await getBOFileRowsForSciper(String(absence.sciper))
  const analysis = rows === null ? null : analyzeStudentBORows(rows)
  const decisions =
    rows === null
      ? null
      : getDistinctDecisions(
          rows.map((row) => row["Détails décision commission"]),
        )

  const saeDecision = toSaeDecision(absence)

  const registrations = absence.deferred_exam_registration
  const deferredExamDates = await getPlannedDeferredExamDates([
    ...new Set(registrations.map(({ exam_code: code }) => code)),
  ])

  return {
    absenceId,
    decisions,
    analysis,
    saeDecision,
    registrations: registrations.map((registration) => {
      const deferredExamDate =
        deferredExamDates.get(registration.exam_code) ?? null
      return {
        id: registration.id,
        exam_code: registration.exam_code,
        exam_name: registration.exam_name,
        exam_date: registration.exam_date,
        tablet_requested: registration.tablet_requested,
        deferredExamDate,
        display: getAccommodationDisplay({
          analysis,
          saeDecision,
          tabletRequested: registration.tablet_requested,
          deferredExamDate,
        }),
      }
    }),
  }
}

/* Ids of the absences with at least one deferred exam whose accommodations
are "to review", for the list of the absences. The BO file is read once. */
export async function getAbsenceIdsToReview(): Promise<number[]> {
  await requirePermission(Permission.SAE)

  const absences = await prisma.exam_student_absence.findMany({
    where: { deferred_exam_registration: { some: {} } },
    select: {
      id: true,
      sciper: true,
      sae_extra_time_percent: true,
      sae_breaks_cap_percent: true,
      sae_reviewed_at: true,
      sae_reviewed_by: true,
      deferred_exam_registration: {
        select: { exam_code: true, tablet_requested: true },
      },
    },
  })

  const decisionsBySciper = await getBOFileDecisionsBySciper()
  const deferredExamDates = await getPlannedDeferredExamDates([
    ...new Set(
      absences.flatMap((absence) =>
        absence.deferred_exam_registration.map(({ exam_code: code }) => code),
      ),
    ),
  ])

  return absences
    .filter((absence) => {
      const analysis =
        decisionsBySciper === null
          ? null
          : analyzeStudentDecisions(
              decisionsBySciper.get(String(absence.sciper)) ?? [],
            )
      const saeDecision = toSaeDecision(absence)

      return absence.deferred_exam_registration.some(
        (registration) =>
          getAccommodationDisplay({
            analysis,
            saeDecision,
            tabletRequested: registration.tablet_requested,
            deferredExamDate:
              deferredExamDates.get(registration.exam_code) ?? null,
          }).status === "to_review",
      )
    })
    .map(({ id }) => id)
}

type DecimalValue = { toString(): string }

function toSaeDecision(absence: {
  sae_reviewed_at: Date | null
  sae_reviewed_by: number | null
  sae_extra_time_percent: DecimalValue | null
  sae_breaks_cap_percent: DecimalValue | null
}): AbsenceAccommodations["saeDecision"] {
  return {
    reviewedAt: absence.sae_reviewed_at,
    reviewedBy: absence.sae_reviewed_by,
    extraTimePercent: toPercent(absence.sae_extra_time_percent),
    breaksCapPercent: toPercent(absence.sae_breaks_cap_percent),
  }
}

// Prisma Decimal => number
function toPercent(value: DecimalValue | null): number | null {
  return value === null ? null : Number(value.toString())
}

// Over 0 and at most 100 %, with 2 decimals at most (column DECIMAL(5,2))
function isValidPercent(value: number | null): boolean {
  return (
    value === null ||
    (typeof value === "number" &&
      Number.isFinite(value) &&
      value > 0 &&
      value <= 100 &&
      // value * 100 is not exact for every decimal (0.29 * 100 = 28.999...)
      Math.abs(Math.round(value * 100) - value * 100) < 1e-6)
  )
}

/* Saves the decision of the SAE: it replaces the analysis of the BO file for
the whole absence. The tablet is given for each deferred exam of the absence. */
export async function saveSaeAccommodations(
  absenceId: number,
  input: SaeAccommodationsInput,
): Promise<void> {
  const user = await requirePermission(Permission.SAE)
  if (!Number.isInteger(absenceId)) throw new Error("Invalid absence")

  const { extraTimePercent, breaksCapPercent, tablets } = input
  if (!isValidPercent(extraTimePercent) || !isValidPercent(breaksCapPercent)) {
    throw new Error("A percent must be over 0 and at most 100")
  }

  const absence = await prisma.exam_student_absence.findUnique({
    where: { id: absenceId },
    include: { deferred_exam_registration: { select: { id: true } } },
  })
  if (!absence) throw new Error("Absence not found")

  const registrationIds = absence.deferred_exam_registration.map(({ id }) => id)
  const answeredIds = new Set(
    tablets.map(({ registrationId }) => registrationId),
  )
  const isEveryExamAnswered =
    tablets.length === registrationIds.length &&
    answeredIds.size === registrationIds.length &&
    registrationIds.every((id) => answeredIds.has(id)) &&
    tablets.every(({ tabletRequested }) => typeof tabletRequested === "boolean")
  if (!isEveryExamAnswered) {
    throw new Error("The tablet must be given for each deferred exam")
  }

  await prisma.$transaction([
    prisma.exam_student_absence.update({
      where: { id: absenceId },
      data: {
        sae_extra_time_percent: extraTimePercent,
        sae_breaks_cap_percent: breaksCapPercent,
        sae_reviewed_at: new Date(),
        sae_reviewed_by: Number(user.sciper),
      },
    }),
    ...tablets.map(({ registrationId, tabletRequested }) =>
      prisma.deferred_exam_registration.update({
        where: { id: registrationId },
        data: { tablet_requested: tabletRequested },
      }),
    ),
  ])
}
