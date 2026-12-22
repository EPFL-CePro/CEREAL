import {
  type DeferredExamSlot,
  type DeferredSessionDaySlot,
} from "@/areas/deferred-exams/shared/types/deferred-session"
import {
  type AccommodationDisplay,
  hasAccommodationsToOrganise,
} from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  type TrackedExam,
  type TrackedRegistration,
} from "@/areas/deferred-exams/tracking/types"
import {
  getStudentExamTimes,
  type StudentExamTime,
} from "@/areas/deferred-exams/tracking/utils/exam-schedule"
import { formatDottedDate } from "@/areas/deferred-exams/tracking/utils/teacher-email-content"
import { formatDateOnlyValue } from "@/lib/dates/date-time"

// The slots exported: the morning, the afternoon or both
export type DayExportSlots = DeferredExamSlot | "both"

type ExportedExam = Pick<TrackedExam, "exam_code" | "exam_name" | "slot"> & {
  registrations: Pick<
    TrackedRegistration,
    | "id"
    | "sac_status"
    | "sciper"
    | "first_name"
    | "last_name"
    | "accommodations"
    | "exam_start_time"
    | "exam_end_time"
  >[]
}

// One accepted student at one exam of the day
export type DayExportRow = {
  sciper: number
  first_name: string
  last_name: string
  exam_code: string
  exam_name: string // Name given to the exam in the session
  slot: DeferredExamSlot
  accommodations: AccommodationDisplay // For the date of this day
  time: StudentExamTime // Start and end of the student at this exam
}

const SLOT_ORDER = { morning: 0, afternoon: 1 }
const SLOT_LABELS = { morning: "AM", afternoon: "PM" }
const FILENAME_SLOTS = { morning: "AM", afternoon: "PM", both: "AM-PM" }

const TO_REVIEW = "TO REVIEW"
const UNKNOWN_DURATION = "UNKNOWN DURATION"

// 33.33 => "33.33%": the exact percent, not the rounded one of the badges
function formatPercent(value: number | null): string {
  return value === null ? "" : `${value}%`
}

// EXTRA_TIME, BREAKS and TABLET cells: "TO REVIEW" everywhere while the SAE
// has not checked the accommodations
function accommodationCells(accommodations: AccommodationDisplay): string[] {
  if (accommodations.status === "to_review") {
    return [TO_REVIEW, TO_REVIEW, TO_REVIEW]
  }
  return [
    formatPercent(accommodations.extraTimePercent),
    formatPercent(accommodations.breaksCapPercent),
    accommodations.tablet ? "Yes" : "",
  ]
}

// START and END cells: the reason when the times cannot be given
function timeCells(time: StudentExamTime): string[] {
  switch (time.status) {
    case "scheduled":
      return [time.start, time.end]
    case "to_review":
      return [TO_REVIEW, TO_REVIEW]
    case "unknown_duration":
      return [UNKNOWN_DURATION, UNKNOWN_DURATION]
    case "no_schedule":
      return ["", ""]
  }
}

/* Accepted students of the exams of the day in the given slots: one row per
student and exam (a student with two exams, or an exam planned in the morning
and in the afternoon, gives two rows). The times of each student come from the
hours of the slot of the exam (`daySlots`, the hours of the day). The students
with accommodations come first in the whole file, then the rows are sorted by
slot, exam code and name. */
export function getDayExportRows(
  exams: ExportedExam[],
  slots: DayExportSlots,
  daySlots: DeferredSessionDaySlot[],
): DayExportRow[] {
  return exams
    .filter((exam) => slots === "both" || exam.slot === slots)
    .flatMap((exam) => {
      const accepted = exam.registrations.filter(
        (registration) => registration.sac_status === "accepted",
      )
      // Computed on the accepted students only: they all take the exam
      const times = getStudentExamTimes(
        daySlots.find((daySlot) => daySlot.slot === exam.slot) ?? null,
        accepted,
      )
      return accepted.map((registration) => ({
        sciper: registration.sciper,
        first_name: registration.first_name,
        last_name: registration.last_name,
        exam_code: exam.exam_code,
        exam_name: exam.exam_name,
        slot: exam.slot,
        accommodations: registration.accommodations,
        time: times.get(registration.id)!,
      }))
    })
    .sort(
      (a, b) =>
        Number(hasAccommodationsToOrganise(b.accommodations)) -
          Number(hasAccommodationsToOrganise(a.accommodations)) ||
        SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] ||
        a.exam_code.localeCompare(b.exam_code) ||
        a.last_name.localeCompare(b.last_name) ||
        a.first_name.localeCompare(b.first_name),
    )
}

/* Cells of the exported file (CSV or Excel), header included. PLACE and ROOM are
left empty: the admin fills them by hand. EMAIL is empty when the student's
email was not found. DATE is the date of the deferred exam (DD.MM.YYYY). START
and END give the times of the student ("TO REVIEW", "UNKNOWN DURATION", or empty
when the hours of the slot are not set). EXTRA_TIME and BREAKS give the exact percents, TABLET is
"Yes" when the student asked for one. */
export function getDayExportCells(
  rows: DayExportRow[],
  emailsBySciper: Map<number, string>,
  date: Date,
): (string | number)[][] {
  return [
    [
      "PLACE",
      "ROOM",
      "EMAIL",
      "SCIPER",
      "FIRSTNAME",
      "LASTNAME",
      "COURSE_CODE",
      "COURSE_NAME",
      "DATE",
      "AM/PM",
      "START",
      "END",
      "EXTRA_TIME",
      "BREAKS",
      "TABLET",
    ],
    ...rows.map((row) => [
      "",
      "",
      emailsBySciper.get(row.sciper) ?? "",
      row.sciper,
      row.first_name,
      row.last_name,
      row.exam_code,
      row.exam_name,
      formatDottedDate(date),
      SLOT_LABELS[row.slot],
      ...timeCells(row.time),
      ...accommodationCells(row.accommodations),
    ]),
  ]
}

// Without extension: "deferred_2026-07-06_AM", "deferred_2026-07-06_AM-PM"
export function getDayExportFilename(
  date: Date,
  slots: DayExportSlots,
): string {
  return `deferred_${formatDateOnlyValue(date)}_${FILENAME_SLOTS[slots]}`
}

const students = (count: number) =>
  count === 1 ? "1 student" : `${count} students`

/* Warnings shown with the export about the times: they are never a reason not
to export. One warning for each kind of problem. */
export function getDayExportTimeWarnings(rows: DayExportRow[]): string[] {
  const warnings: string[] = []

  const slotsWithoutHours = [
    ...new Set(
      rows
        .filter((row) => row.time.status === "no_schedule")
        .sort((a, b) => SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot])
        .map((row) => row.slot),
    ),
  ]
  if (slotsWithoutHours.length > 0) {
    warnings.push(
      `The hours of the ${slotsWithoutHours.join(" and the ")} are not set for this day: START and END are empty.`,
    )
  }

  const toReview = rows.filter((row) => row.time.status === "to_review").length
  if (toReview > 0) {
    warnings.push(
      `START and END are "${TO_REVIEW}" for ${students(toReview)}: the SAE must review the accommodations of their exam.`,
    )
  }

  const unknown = rows.filter(
    (row) => row.time.status === "unknown_duration",
  ).length
  if (unknown > 0) {
    warnings.push(
      `START and END are "${UNKNOWN_DURATION}" for ${students(unknown)}: the times of their ordinary exam are unknown.`,
    )
  }

  const late = rows.flatMap((row) =>
    row.time.status === "scheduled" && row.time.exceedsSlotEnd
      ? [
          `${row.first_name} ${row.last_name} (${row.exam_code}, ${row.time.end})`,
        ]
      : [],
  )
  if (late.length > 0) {
    warnings.push(
      `${students(late.length)} ${late.length === 1 ? "ends" : "end"} after the end of the slot: ${late.join(", ")}.`,
    )
  }

  return warnings
}
