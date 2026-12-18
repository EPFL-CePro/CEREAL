import { type Exam } from "@/areas/exams/shared/types"
import {
  type ExamLookups,
  labelOf,
  teacherNamesOf,
} from "@/areas/exams/table/components/exam-labels"
import { parseContact } from "@/areas/exams/table/utils/contact"
import { type Teacher } from "@/lib/epfl/types"
import { toCsv } from "@/lib/files/csv"
import { toXlsx } from "@/lib/files/xlsx"

type ExamReferenceData = {
  lookups: ExamLookups
  teachersByCourse: Record<string, Teacher[]>
}

type ExportColumn = {
  header: string
  value: (
    exam: Exam,
    data: ExamReferenceData,
  ) => string | number | Date | null | undefined
}

// Each header next to its value, so that the two lists can't get out of order
const EXPORT_COLUMNS: ExportColumn[] = [
  { header: "ID", value: (exam) => exam.id },
  { header: "Code", value: (exam) => exam.code },
  { header: "Nom", value: (exam) => exam.name },
  {
    header: "Enseignants",
    // An empty list (course found without teachers) gives "" and so "None"
    value: (exam, { teachersByCourse }) =>
      teachersByCourse[exam.code]
        ? teacherNamesOf(teachersByCourse, exam.code).join(";")
        : "No teacher",
  },
  {
    header: "Emails enseignants",
    value: (exam, { teachersByCourse }) =>
      (teachersByCourse[exam.code] ?? [])
        .map((t) => t.email || "Not set")
        .join(";"),
  },
  {
    header: "Contact",
    // "Not set": no contact, which the export writes "None"
    value: (exam) => {
      const contact = parseContact(exam.contact)?.email
      return contact === "Not set" ? null : contact
    },
  },
  {
    header: "Date examen",
    value: (exam) => (exam.exam_date ? new Date(exam.exam_date) : null),
  },
  {
    header: "Type",
    value: (exam, { lookups }) => labelOf(lookups.examType, exam.exam_type_id),
  },
  {
    header: "Niveau service",
    value: (exam, { lookups }) =>
      labelOf(lookups.serviceLevel, exam.service_level_id),
  },
  {
    header: "Service",
    value: (exam, { lookups }) => labelOf(lookups.service, exam.service_id),
  },
  {
    header: "Status",
    value: (exam, { lookups }) =>
      labelOf(lookups.examStatus, exam.exam_status_id),
  },
  { header: "Semestre", value: (exam) => exam.exam_semester },
  { header: "Nombre étudiants", value: (exam) => exam.nb_students },
  { header: "Nombre pages", value: (exam) => exam.nb_pages },
  { header: "Remarque", value: (exam) => exam.remark },
  { header: "Responsable", value: (exam) => exam.responsible_id },
]

type ExportCell = string | number | Date

// Header and rows of the exams, an empty value gives "None"
export function examsExportRows(
  exams: Exam[],
  data: ExamReferenceData,
): ExportCell[][] {
  return [
    EXPORT_COLUMNS.map((column) => column.header),
    ...exams.map((exam) =>
      EXPORT_COLUMNS.map((column) => {
        const value = column.value(exam, data)
        return value === null || value === undefined || value === ""
          ? "None"
          : value
      }),
    ),
  ]
}

export async function examsToCsv(
  exams: Exam[],
  data: ExamReferenceData,
): Promise<Blob> {
  const rows = examsExportRows(exams, data).map((row) =>
    row.map((cell) =>
      cell instanceof Date ? cell.toLocaleDateString("fr-FR") : cell,
    ),
  )
  return new Blob([toCsv(rows)], { type: "text/csv;charset=utf-8" })
}

export function examsToXlsx(
  exams: Exam[],
  data: ExamReferenceData,
): Promise<Blob> {
  return toXlsx(examsExportRows(exams, data), "Examens")
}
