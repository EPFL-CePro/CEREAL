import "server-only"

import { getBOFileRowsForSciper } from "@/areas/deferred-exams/shared/server/files"
import { type BoFileForUser } from "@/areas/deferred-exams/shared/types/bo-file"
import {
  analyzeStudentDecisions,
  type CommissionDecisionAnalysis,
  getDistinctDecisions,
  getStudentAccommodationsToShow,
} from "@/areas/deferred-exams/shared/utils/commission-decision"
import { formatDateInputValue } from "@/lib/dates/date-time"

/* The BO file is always up to date: the decisions are read from it every time
and never copied in the database. Both functions return null when no BO file
is uploaded. */

// Texts of the commission decisions of a student, each one once
export async function getCommissionDecisionsForSciper(
  sciper: number,
): Promise<string[] | null> {
  const rows = await getBOFileRowsForSciper(String(sciper))
  if (rows === null) return null

  return getDistinctDecisions(
    rows.map((row) => row["Détails décision commission"]),
  )
}

// Accommodations found by the analyzer in the BO rows of one student
export function analyzeStudentBORows(
  rows: BoFileForUser[],
): CommissionDecisionAnalysis {
  return analyzeStudentDecisions(
    rows.map((row) => row["Détails décision commission"]),
  )
}

// Accommodations of a student found by the analyzer
export async function getStudentAccommodationsAnalysis(
  sciper: number,
): Promise<CommissionDecisionAnalysis | null> {
  const rows = await getBOFileRowsForSciper(String(sciper))
  if (rows === null) return null

  return analyzeStudentBORows(rows)
}

/* True when the student has the tablet right shown at registration: then the
student must say for each deferred exam if a tablet is needed. */
export async function hasTabletRightAtRegistration(
  sciper: number,
): Promise<boolean> {
  const analysis = await getStudentAccommodationsAnalysis(sciper)
  return (
    getStudentAccommodationsToShow(analysis, formatDateInputValue(new Date()))
      ?.tablet === true
  )
}
