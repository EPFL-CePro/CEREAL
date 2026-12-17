import { type Exam } from "@/areas/exams/shared/types"
import {
  type ExamLookups,
  labelOf,
  teacherNamesOf,
} from "@/areas/exams/table/components/exam-labels"
import { parseContact } from "@/areas/exams/table/utils/contact"
import { type Teacher } from "@/lib/epfl/types"

type ExamReferenceData = {
  lookups: ExamLookups
  teachersByCourse: Record<string, Teacher[]>
}

type CsvColumn = {
  header: string
  value: (exam: Exam, data: ExamReferenceData) => unknown
}

// Each header next to its value, so that the two lists can't get out of order
const CSV_COLUMNS: CsvColumn[] = [
  { header: "ID", value: (exam) => exam.id },
  { header: "Code", value: (exam) => exam.code },
  { header: "Nom", value: (exam) => exam.name },
  {
    header: "Enseignants",
    // An empty list (course found without teachers) gives "" and so "None"
    value: (exam, { teachersByCourse }) =>
      teachersByCourse[exam.code]
        ? teacherNamesOf(teachersByCourse, exam.code).join(" | ")
        : "No teacher",
  },
  {
    header: "Emails enseignants",
    value: (exam, { teachersByCourse }) =>
      (teachersByCourse[exam.code] ?? [])
        .map((t) => t.email)
        .filter(Boolean)
        .join(";"),
  },
  { header: "Contact", value: (exam) => parseContact(exam.contact)?.email },
  {
    header: "Date examen",
    value: (exam) =>
      exam.exam_date
        ? new Date(exam.exam_date).toLocaleDateString("fr-FR")
        : null,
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

// Quoted, so that the commas, quotes and line breaks of a cell (mainly the remark) don't break the CSV
function csvCell(value: unknown) {
  const text =
    value === null || value === undefined || value === ""
      ? "None"
      : String(value)
  return `"${text.replaceAll('"', '""')}"`
}

function downloadFile(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = fileName
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function exportExamsToCSV(exams: Exam[], data: ExamReferenceData) {
  const csv = [
    CSV_COLUMNS.map((column) => column.header),
    ...exams.map((exam) =>
      CSV_COLUMNS.map((column) => column.value(exam, data)),
    ),
  ]
    .map((row) => row.map(csvCell).join(","))
    .join("\r\n")

  downloadFile(
    new Blob([csv], { type: "text/csv;charset=utf-8" }),
    `exported_exams_${new Date().toISOString().split("T")[0]}.csv`,
  )
}
