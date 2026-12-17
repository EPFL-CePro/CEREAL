import { hasAccommodationsToOrganise } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  formatDateOnlyValue,
  fromDatabaseDateTime,
} from "@/lib/dates/date-time"
import { toCsv } from "@/lib/files/csv"
import { type MailAttachment } from "@/lib/mail/send-template"
import { type TrackedRegistration } from "@/areas/deferred-exams/tracking/types"

// Sentences of the email body, French then English: the list itself is in the attached CSV file
export const STUDENTS_LIST_MESSAGES = {
  fr: "Cf liste en pièce jointe.",
  en: "Please find the list attached.",
}
export const NO_STUDENT_MESSAGES = {
  fr: "Aucun·e étudiant·e n’est inscrit·e à cet examen différé.",
  en: "No student is registered to this deferred exam.",
}

// The teachers must submit the PDF of the exam one week before it
const SUBMISSION_DEADLINE_DAYS_BEFORE_EXAM = 7

export type StudentRegistration = Pick<
  TrackedRegistration,
  "sac_status" | "sciper" | "first_name" | "last_name" | "accommodations"
>

/* Only the accepted registrations are sent to the teachers. The students with
accommodations come first, so that the teachers can organise them, but the
accommodations themselves are never sent. Then sorted by last name. */
function getAcceptedStudents(registrations: StudentRegistration[]) {
  return registrations
    .filter((registration) => registration.sac_status === "accepted")
    .sort(
      (a, b) =>
        Number(hasAccommodationsToOrganise(b.accommodations)) -
          Number(hasAccommodationsToOrganise(a.accommodations)) ||
        a.last_name.localeCompare(b.last_name) ||
        a.first_name.localeCompare(b.first_name),
    )
}

/* CSV file of the accepted students (SCIPER, FIRSTNAME, LASTNAME). Starts with
a UTF-8 BOM so that Excel shows the accented names correctly. */
export function buildStudentsCsv(registrations: StudentRegistration[]): string {
  return toCsv([
    ["SCIPER", "FIRSTNAME", "LASTNAME"],
    ...getAcceptedStudents(registrations).map((student) => [
      student.sciper,
      student.first_name,
      student.last_name,
    ]),
  ])
}

// Name of the attached file, e.g. "CS-101_2026-07-06_students.csv"
export function getStudentsCsvFilename(
  examCode: string,
  examDate: Date,
): string {
  const safeCode = examCode.replace(/[^A-Za-z0-9-]/g, "_")
  return `${safeCode}_${formatDateOnlyValue(examDate)}_students.csv`
}

/* The CSV file attached to the email, or null when no student is accepted: the
email body then only says that nobody is registered. */
export function buildStudentsAttachment(
  examCode: string,
  examDate: Date,
  registrations: StudentRegistration[],
): MailAttachment | null {
  if (getAcceptedStudents(registrations).length === 0) return null

  return {
    filename: getStudentsCsvFilename(examCode, examDate),
    content: buildStudentsCsv(registrations),
    contentType: "text/csv; charset=utf-8",
  }
}

// French and English sentences saying where the list is, or that nobody is registered
export function formatStudentsSummary(registrations: StudentRegistration[]): {
  fr: string
  en: string
} {
  return getAcceptedStudents(registrations).length === 0
    ? NO_STUDENT_MESSAGES
    : STUDENTS_LIST_MESSAGES
}

/* Deadline to submit the PDF of the exam: 7 calendar days before the deferred
exam (weekends included). The date is computed on the local calendar day, so
that a change of time between both dates does not shift it. */
export function getSubmissionDeadline(examDate: Date): Date {
  const day = fromDatabaseDateTime(examDate)
  return new Date(
    day.getFullYear(),
    day.getMonth(),
    day.getDate() - SUBMISSION_DEADLINE_DAYS_BEFORE_EXAM,
  )
}

// 2027-07-10 -> "10.07.2027"
export function formatDottedDate(value: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0")
  return `${pad(value.getDate())}.${pad(value.getMonth() + 1)}.${value.getFullYear()}`
}
