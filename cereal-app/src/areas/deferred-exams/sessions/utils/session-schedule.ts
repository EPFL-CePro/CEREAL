import {
  type DeferredExamSlot,
  type DeferredSessionDaySlot,
  type NewDeferredSession,
} from "@/areas/deferred-exams/shared/types/deferred-session"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { parseTimeOfDay } from "@/lib/dates/time-of-day"

/* Hours of a day of a deferred session. Each day has a morning, an afternoon
or both: a slot that is not given is not used that day. Each slot has a start
time, an end time and the rule of the extra time (before or after the exam). */

const SLOTS: DeferredExamSlot[] = ["morning", "afternoon"]
const EXTRA_TIME_PLACEMENTS = ["before", "after"]

export type DayScheduleInput = {
  slots: DeferredSessionDaySlot[]
  examSlots: DeferredExamSlot[] // Slot of each exam planned this day
}

const capitalize = (text: string) => text[0].toUpperCase() + text.slice(1)

function getSlotError(slot: DeferredSessionDaySlot): string | null {
  const name = slot.slot
  const start = parseTimeOfDay(slot.start_time)
  const end = parseTimeOfDay(slot.end_time)
  if (start === null) return `The ${name} start time is not valid.`
  if (end === null) return `The ${name} end time is not valid.`
  if (end <= start) return `${capitalize(name)} must end after it starts.`
  if (!EXTRA_TIME_PLACEMENTS.includes(slot.extra_time_placement)) {
    return `The extra time rule of the ${name} is not valid.`
  }
  return null
}

/* First error of the hours of a day, null when they are valid. Checked by the
form and again by the server before saving the session. */
export function getDayScheduleError({
  slots,
  examSlots,
}: DayScheduleInput): string | null {
  if (slots.length === 0) return "Choose the morning, the afternoon or both."
  if (slots.some((slot) => !SLOTS.includes(slot.slot))) {
    return "Unknown slot."
  }
  if (new Set(slots.map((slot) => slot.slot)).size !== slots.length) {
    return "The same slot is given more than once."
  }

  for (const slot of slots) {
    const error = getSlotError(slot)
    if (error) return error
  }

  const morning = slots.find((slot) => slot.slot === "morning")
  const afternoon = slots.find((slot) => slot.slot === "afternoon")
  if (
    morning &&
    afternoon &&
    parseTimeOfDay(morning.end_time)! > parseTimeOfDay(afternoon.start_time)!
  ) {
    return "The morning must end before the afternoon starts."
  }

  const missing = SLOTS.find(
    (name) =>
      examSlots.includes(name) && !slots.some((slot) => slot.slot === name),
  )
  if (missing) {
    return `An exam is planned in the ${missing}, which is not chosen for this day.`
  }
  return null
}

/* First error of the hours of the days of a session, prefixed with the date
of the day ("2026-07-06: ..."), null when they are all valid. */
export function getSessionScheduleError(
  days: Pick<NewDeferredSession["days"][number], "date" | "slots" | "exams">[],
): string | null {
  for (const day of days) {
    const error = getDayScheduleError({
      slots: day.slots,
      examSlots: day.exams.map((exam) => exam.slot),
    })
    if (error) return `${formatDateOnlyValue(day.date)}: ${error}`
  }
  return null
}
