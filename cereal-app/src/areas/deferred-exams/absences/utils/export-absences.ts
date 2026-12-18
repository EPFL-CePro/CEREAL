import { type Absence } from "@/areas/deferred-exams/absences/types/absence"
import { type DiffExam } from "@/areas/deferred-exams/absences/types/deferred-exam"
import { type SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"
import { SAC_STATUS_LABELS } from "@/areas/deferred-exams/shared/utils/sac-status"
import { formatDateInputValue } from "@/lib/dates/date-time"
import { downloadFile } from "@/lib/files/download"
import { toXlsx } from "@/lib/files/xlsx"

export type ExportMode = "all" | "accepted" | "by-student" | "by-exam"

type Row = Record<string, string | number>

function dateToString(date: Date | string) {
  return new Date(date).toLocaleDateString("fr-FR")
}

function booleanToString(value: boolean | null | undefined) {
  if (value === null || value === undefined) return ""
  return value ? "Yes" : "No"
}

function sacStatusToString(value: SacStatus | undefined) {
  return value ? SAC_STATUS_LABELS[value] : ""
}

function sanitizeFileName(name: string) {
  return name.replace(/[^a-zA-Z0-9_-]/g, "_")
}

function studentColumns(absence: Absence): Row {
  return {
    Sciper: String(absence.sciper),
    "First name": absence.first_name,
    "Last name": absence.last_name,
  }
}

function absenceColumns(absence: Absence): Row {
  return {
    ...studentColumns(absence),
    "Begin date": dateToString(absence.certificate_date_from),
    "Ending date": dateToString(absence.certificate_date_to),
    Comment: absence.comment ?? "",
    Accepted: sacStatusToString(absence.sac_status),
    "Created on": dateToString(absence.created_at),
  }
}

function examColumns(exam?: DiffExam): Row {
  return {
    "Course code": exam?.exam_code ?? "",
    "Course name": exam?.exam_name ?? "",
    "Exam date": exam ? dateToString(exam.exam_date) : "",
    "SAC accepted": sacStatusToString(exam?.sac_status),
    "SAC remark": exam?.sac_remark ?? "",
    "ISA has grade": booleanToString(exam?.isa_has_grade),
  }
}

function isAcceptedRegistration(absence: Absence, exam: DiffExam) {
  return absence.sac_status === "accepted" && exam.sac_status === "accepted"
}

function absencesToRows(absences: Absence[]): Row[] {
  return absences.flatMap((absence) =>
    absence.deferred_exam_registrations.length > 0
      ? absence.deferred_exam_registrations.map((exam) => ({
          ...absenceColumns(absence),
          ...examColumns(exam),
        }))
      : [{ ...absenceColumns(absence), ...examColumns() }],
  )
}

function acceptedRegistrations(absences: Absence[]) {
  return absences.flatMap((absence) =>
    absence.deferred_exam_registrations
      .filter((exam) => isAcceptedRegistration(absence, exam))
      .map((exam) => ({ absence, exam })),
  )
}

// The keys of the first row are the headers: every row has the same columns
async function writeRows(rows: Row[], sheetName: string, fileName: string) {
  const headers = Object.keys(rows[0])
  const blob = await toXlsx(
    [headers, ...rows.map((row) => headers.map((header) => row[header]))],
    sheetName,
  )
  downloadFile(blob, fileName)
}

/*
 Exports absences as XLSX file(s) according to the chosen mode.
 Returns false when there is nothing to export.
*/
export async function exportAbsences(
  absences: Absence[],
  mode: ExportMode,
): Promise<boolean> {
  const today = formatDateInputValue(new Date())

  switch (mode) {
    case "all":
    case "accepted": {
      const selected =
        mode === "all"
          ? absences
          : absences.filter((absence) => absence.sac_status === "accepted")
      const rows = absencesToRows(selected)
      if (rows.length === 0) return false
      await writeRows(rows, "Absences", `absences_${mode}_${today}.xlsx`)
      return true
    }
    case "by-student": {
      const registrations = acceptedRegistrations(absences).sort(
        (a, b) =>
          a.absence.last_name.localeCompare(b.absence.last_name) ||
          a.absence.first_name.localeCompare(b.absence.first_name) ||
          Number(a.absence.sciper) - Number(b.absence.sciper) ||
          new Date(a.exam.exam_date).getTime() -
            new Date(b.exam.exam_date).getTime(),
      )
      if (registrations.length === 0) return false
      const rows = registrations.map(({ absence, exam }) => ({
        ...studentColumns(absence),
        "Course code": exam.exam_code,
        "Course name": exam.exam_name,
        "Exam date": dateToString(exam.exam_date),
        "SAC remark": exam.sac_remark ?? "",
      }))
      await writeRows(rows, "By student", `absences_by-student_${today}.xlsx`)
      return true
    }
    case "by-exam": {
      const groups = new Map<string, { exam: DiffExam; rows: Row[] }>()
      for (const { absence, exam } of acceptedRegistrations(absences)) {
        const key = `${exam.exam_code}_${formatDateInputValue(new Date(exam.exam_date))}`
        if (!groups.has(key)) groups.set(key, { exam, rows: [] })
        groups.get(key)!.rows.push({
          ...studentColumns(absence),
          ...examColumns(exam),
        })
      }
      if (groups.size === 0) return false
      for (const [key, { exam, rows }] of groups) {
        await writeRows(
          rows,
          sanitizeFileName(exam.exam_code),
          `${sanitizeFileName(key)}.xlsx`,
        )
      }
      return true
    }
  }
}
