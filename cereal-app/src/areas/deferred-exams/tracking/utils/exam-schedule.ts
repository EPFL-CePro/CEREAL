import { type AccommodationDisplay } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import { formatTimeOfDay, parseTimeOfDay } from "@/lib/dates/time-of-day"
import { type DeferredSessionDaySlot } from "@/areas/deferred-exams/shared/types/deferred-session"

/* Start and end times of each student at a deferred exam.

The exam lasts as long as the ordinary exam the student missed (its start and
end times in the BO file, kept with the registration). The extra time is a
percent of that duration, rounded up to the minute. The breaks are not part of
the times: they are handled in the room.

- Extra time "after": everybody starts at the start of the slot, the students
  with extra time end later.
- Extra time "before": everybody ends at the same time. The student who needs
  the longest time starts at the start of the slot, the others start later.

The end of the slot is a limit: a student who ends later is flagged, the
times are still given. */

export type StudentExamTime =
  | {
      status: "scheduled"
      start: string // "HH:MM"
      end: string
      exceedsSlotEnd: boolean // Ends after the end of the slot
    }
  | { status: "to_review" } // Accommodations still to review by the SAE
  | { status: "unknown_duration" } // Times of the ordinary exam unknown
  | { status: "no_schedule" } // Hours of the slot not set for the day

export type ExamScheduleRegistration = {
  id: number
  exam_start_time: string | null // Ordinary exam, "HH:MM"
  exam_end_time: string | null
  accommodations: AccommodationDisplay
}

// Duration of the ordinary exam in minutes, null when its times are unknown
export function getOrdinaryDuration(
  startTime: string | null,
  endTime: string | null,
): number | null {
  const start = startTime === null ? null : parseTimeOfDay(startTime)
  const end = endTime === null ? null : parseTimeOfDay(endTime)
  if (start === null || end === null || end <= start) return null
  return end - start
}

/* Extra minutes for the duration, rounded up: 120 min at 33.33% gives 40.
Computed on hundredths of percent in integers: 60 min at 25% gives exactly 15,
never 16 because of a floating point error. */
export function getExtraMinutes(
  duration: number,
  extraTimePercent: number | null,
): number {
  if (extraTimePercent === null) return 0
  const hundredths = Math.round(extraTimePercent * 100)
  return Math.ceil((duration * hundredths) / 10_000)
}

type TotalTime =
  | { status: "to_review" }
  | { status: "unknown_duration" }
  | { status: "known"; minutes: number }

// Minutes the student needs: the duration and the extra time
function getTotalTime(registration: ExamScheduleRegistration): TotalTime {
  const { accommodations } = registration
  if (accommodations.status === "to_review") return { status: "to_review" }
  const duration = getOrdinaryDuration(
    registration.exam_start_time,
    registration.exam_end_time,
  )
  if (duration === null) return { status: "unknown_duration" }
  return {
    status: "known",
    minutes:
      duration + getExtraMinutes(duration, accommodations.extraTimePercent),
  }
}

/* Times of the students of one exam in one slot, by registration id. Give the
accepted registrations only: with the extra time "before", the common end
depends on every student of the exam. Then one student whose time is unknown
makes the times of the whole exam unknown ("to review" first). */
export function getStudentExamTimes(
  slot: DeferredSessionDaySlot | null,
  registrations: ExamScheduleRegistration[],
): Map<number, StudentExamTime> {
  const times = new Map<number, StudentExamTime>()
  const slotStart = slot === null ? null : parseTimeOfDay(slot.start_time)
  const slotEnd = slot === null ? null : parseTimeOfDay(slot.end_time)
  if (slot === null || slotStart === null || slotEnd === null) {
    for (const { id } of registrations) times.set(id, { status: "no_schedule" })
    return times
  }

  const totals = registrations.map((registration) => ({
    id: registration.id,
    total: getTotalTime(registration),
  }))
  const scheduled = (start: number, end: number): StudentExamTime => ({
    status: "scheduled",
    start: formatTimeOfDay(start),
    end: formatTimeOfDay(end),
    exceedsSlotEnd: end > slotEnd,
  })

  if (slot.extra_time_placement === "after") {
    for (const { id, total } of totals) {
      times.set(
        id,
        total.status === "known"
          ? scheduled(slotStart, slotStart + total.minutes)
          : { status: total.status },
      )
    }
    return times
  }

  const unknown =
    totals.find(({ total }) => total.status === "to_review") ??
    totals.find(({ total }) => total.status === "unknown_duration")
  if (unknown) {
    const status = unknown.total.status as "to_review" | "unknown_duration"
    for (const { id } of totals) times.set(id, { status })
    return times
  }

  const minutes = totals.map(({ total }) =>
    total.status === "known" ? total.minutes : 0,
  )
  const commonEnd = slotStart + Math.max(...minutes)
  totals.forEach(({ id }, index) => {
    times.set(id, scheduled(commonEnd - minutes[index], commonEnd))
  })
  return times
}
