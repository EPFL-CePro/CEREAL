import "server-only"

import {
  analyzeStudentDecisions,
  type CommissionDecisionAnalysis,
  getDistinctDecisions,
} from "@/app/lib/accommodations/commission-decision"
import { getBOFileRowsForSciper } from "@/app/lib/files/deferred-exams-files"
import { type BoFileForUser } from "@/types/boFile"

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
