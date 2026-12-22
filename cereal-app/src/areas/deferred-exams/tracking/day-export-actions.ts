"use server"
// TODO - Merge into tracking/actions.ts (one actions file per feature)

import { getActiveDeferredSessionTracking } from "@/areas/deferred-exams/shared/database"
import {
  type DayExportSlots,
  getDayExportCells,
  getDayExportFilename,
  getDayExportRows,
  getDayExportTimeWarnings,
} from "@/areas/deferred-exams/tracking/utils/day-export"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { fetchMultiplePersonsBySciper } from "@/lib/epfl/epfl-api"

const EXPORT_SLOTS: DayExportSlots[] = ["morning", "afternoon", "both"]

// The file itself (CSV or Excel) is built in the browser
export type DayExportFile = {
  name: string // Without extension
  cells: (string | number)[][] // Header included
}

// `file` is null when no student is accepted in the chosen slots
export type DayExportResult =
  | { success: true; file: DayExportFile | null; warnings: string[] }
  | { success: false; error: string }

// Email of each student found on api.epfl.ch (the others are left out)
async function fetchStudentEmails(
  scipers: number[],
): Promise<Map<number, string>> {
  const persons = await fetchMultiplePersonsBySciper(scipers.join(","))
  return new Map(
    persons
      .filter((person) => person.email)
      .map((person) => [Number(person.id), person.email]),
  )
}

/* Content of the file of the accepted students of a day of the active deferred
session, for the morning, the afternoon or both. It can be exported at any time. A
student whose email is not found keeps an empty EMAIL cell: the export is never
blocked, a warning tells how many emails are missing. The times of the
students that cannot be given, or that end after the slot, are warned about
too. */
export async function exportDeferredSessionDay(
  dayId: number,
  slots: DayExportSlots,
): Promise<DayExportResult> {
  await requirePermission(Permission.ADMIN)

  if (!EXPORT_SLOTS.includes(slots)) {
    return { success: false, error: "Unknown slot." }
  }

  const tracking = await getActiveDeferredSessionTracking()
  const day = tracking?.days.find((d) => d.id === dayId)
  if (!day) {
    return {
      success: false,
      error: "This day is not part of the active deferred session.",
    }
  }

  const rows = getDayExportRows(day.exams, slots, day.slots)
  if (rows.length === 0) return { success: true, file: null, warnings: [] }

  const scipers = [...new Set(rows.map((row) => row.sciper))]
  let emails = new Map<number, string>()
  let warning: string | undefined
  try {
    emails = await fetchStudentEmails(scipers)
  } catch (err) {
    console.error(
      `[exportDeferredSessionDay] Students emails failed for day ${dayId}`,
      err,
    )
    warning =
      "The students' emails could not be fetched: the EMAIL column is empty."
  }

  const missing = scipers.filter((sciper) => !emails.has(sciper)).length
  if (!warning && missing > 0) {
    warning =
      missing === 1
        ? "No email found for 1 student: their EMAIL cell is empty."
        : `No email found for ${missing} students: their EMAIL cell is empty.`
  }

  return {
    success: true,
    file: {
      name: getDayExportFilename(day.date, slots),
      cells: getDayExportCells(rows, emails, day.date),
    },
    warnings: [
      ...(warning ? [warning] : []),
      ...getDayExportTimeWarnings(rows),
    ],
  }
}
