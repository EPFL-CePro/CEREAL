// TODO - Merge the files of shared/types/ into shared/types.ts

import { type CommissionDecisionAnalysis } from "@/areas/deferred-exams/shared/utils/commission-decision"

export type XLSXFile = {
  name: string
  size: number
  lastModified: string
  firstSheetName: string
  rowCount: number
  content: Record<string, unknown>[]
}

export type BoFileForUser = {
  SCIPER: number
  "nom étudiant": string
  "prénom étudiant": string
  "Détails décision commission": null | string
  "codification matière (indépendant du plan)": string
  "matière (libellé fr)": string
  "enseignant(s) responsable": string
  // ISO string at UTC midnight, null when the cell is empty or unreadable
  "date séance": string | null
  // "HH:MM", null when the cell is empty or unreadable
  "heure séance": string | null
  "heure fin séance": string | null
  "type d'enseignement": string
  __EMPTY: null
  __EMPTY_1: null
}

// A row of the BO file with an exam date: only those can be deferred
export type BoExam = BoFileForUser & { "date séance": string }

// Problem of the BO file that hides exams from the students
export type BOFileReadIssue =
  | { kind: "missingColumn"; column: string }
  // row: number of the row in the file, as shown by Excel (1 = headers)
  | { kind: "unreadableValue"; column: string; row: number; value: string }

// Answer of /api/cereal/diff-exams/get-bo-user
export type BoUserResponse = {
  boFile: BoFileForUser[] | null
  accommodations: CommissionDecisionAnalysis | null // null when no BO file
}
