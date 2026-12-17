import { describe, expect, it } from "vitest"

import { type DeferredSessionDaySlot } from "@/areas/deferred-exams/shared/types/deferred-session"
import { type AccommodationDisplay } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  type ExamScheduleRegistration,
  getExtraMinutes,
  getOrdinaryDuration,
  getStudentExamTimes,
} from "@/areas/deferred-exams/tracking/utils/exam-schedule"

const BEFORE: DeferredSessionDaySlot = {
  slot: "morning",
  start_time: "08:00",
  end_time: "12:00",
  extra_time_placement: "before",
}

const AFTER: DeferredSessionDaySlot = {
  ...BEFORE,
  extra_time_placement: "after",
}

function reviewed(extraTimePercent: number | null): AccommodationDisplay {
  return {
    status: "reviewed",
    source: "bo",
    extraTimePercent,
    breaksCapPercent: null,
    tablet: false,
    badges: [],
  }
}

const NONE = reviewed(null)
const TO_REVIEW: AccommodationDisplay = { status: "to_review" }

// Ordinary exam of 2 hours by default
function registration(
  id: number,
  accommodations: AccommodationDisplay,
  times: [string | null, string | null] = ["09:15", "11:15"],
): ExamScheduleRegistration {
  return {
    id,
    exam_start_time: times[0],
    exam_end_time: times[1],
    accommodations,
  }
}

const scheduled = (start: string, end: string, exceedsSlotEnd = false) => ({
  status: "scheduled",
  start,
  end,
  exceedsSlotEnd,
})

describe("getOrdinaryDuration", () => {
  it("gives the minutes between the start and the end", () => {
    expect(getOrdinaryDuration("09:15", "12:15")).toBe(180)
    expect(getOrdinaryDuration("14:00", "14:45")).toBe(45)
  })

  it("is null when a time is missing or not valid", () => {
    expect(getOrdinaryDuration(null, "12:15")).toBeNull()
    expect(getOrdinaryDuration("09:15", null)).toBeNull()
    expect(getOrdinaryDuration("9h15", "12:15")).toBeNull()
  })

  it("is null when the end is not after the start", () => {
    expect(getOrdinaryDuration("12:15", "09:15")).toBeNull()
    expect(getOrdinaryDuration("09:15", "09:15")).toBeNull()
  })
})

describe("getExtraMinutes", () => {
  it("gives no extra time without a percent", () => {
    expect(getExtraMinutes(120, null)).toBe(0)
  })

  it("rounds up to the minute", () => {
    expect(getExtraMinutes(120, 33.33)).toBe(40) // 39.996
    expect(getExtraMinutes(125, 33.33)).toBe(42) // 41.66
    expect(getExtraMinutes(90, 20)).toBe(18)
    expect(getExtraMinutes(45, 33.33)).toBe(15) // 14.9985
  })

  it("does not round up an exact result", () => {
    expect(getExtraMinutes(60, 25)).toBe(15)
    expect(getExtraMinutes(180, 10)).toBe(18)
    expect(getExtraMinutes(100, 0.07)).toBe(1) // 0.07
    expect(getExtraMinutes(100, 1)).toBe(1)
  })
})

describe("getStudentExamTimes", () => {
  it("gives nothing without registration", () => {
    expect(getStudentExamTimes(BEFORE, []).size).toBe(0)
  })

  it("has no times when the hours of the slot are not set", () => {
    const times = getStudentExamTimes(null, [
      registration(1, NONE),
      registration(2, reviewed(33.33)),
    ])
    expect(times.get(1)).toEqual({ status: "no_schedule" })
    expect(times.get(2)).toEqual({ status: "no_schedule" })
  })

  describe("extra time after the exam", () => {
    it("starts everybody at the start of the slot", () => {
      const times = getStudentExamTimes(AFTER, [
        registration(1, NONE),
        registration(2, reviewed(33.33)),
        registration(3, reviewed(20)),
      ])
      expect(times.get(1)).toEqual(scheduled("08:00", "10:00"))
      expect(times.get(2)).toEqual(scheduled("08:00", "10:40"))
      expect(times.get(3)).toEqual(scheduled("08:00", "10:24"))
    })

    it("only affects the student whose time is unknown", () => {
      const times = getStudentExamTimes(AFTER, [
        registration(1, NONE),
        registration(2, TO_REVIEW),
        registration(3, NONE, [null, null]),
      ])
      expect(times.get(1)).toEqual(scheduled("08:00", "10:00"))
      expect(times.get(2)).toEqual({ status: "to_review" })
      expect(times.get(3)).toEqual({ status: "unknown_duration" })
    })

    it("says to review rather than unknown duration when both are true", () => {
      const times = getStudentExamTimes(AFTER, [
        registration(1, TO_REVIEW, [null, null]),
      ])
      expect(times.get(1)).toEqual({ status: "to_review" })
    })

    it("flags a student who ends after the end of the slot", () => {
      const times = getStudentExamTimes(AFTER, [
        registration(1, NONE, ["09:00", "12:00"]),
        registration(2, reviewed(33.33), ["09:00", "12:00"]),
      ])
      expect(times.get(1)).toEqual(scheduled("08:00", "11:00"))
      expect(times.get(2)).toEqual(scheduled("08:00", "12:00"))
      const longer = getStudentExamTimes(AFTER, [
        registration(3, reviewed(50), ["09:00", "12:00"]),
      ])
      expect(longer.get(3)).toEqual(scheduled("08:00", "12:30", true))
    })
  })

  describe("extra time before the exam", () => {
    it("ends everybody together, the longest time starting at the start of the slot", () => {
      const times = getStudentExamTimes(BEFORE, [
        registration(1, reviewed(33.33)),
        registration(2, reviewed(20)),
        registration(3, NONE),
      ])
      expect(times.get(1)).toEqual(scheduled("08:00", "10:40"))
      expect(times.get(2)).toEqual(scheduled("08:16", "10:40"))
      expect(times.get(3)).toEqual(scheduled("08:40", "10:40"))
    })

    it("starts everybody at the start of the slot without accommodations", () => {
      const times = getStudentExamTimes(BEFORE, [
        registration(1, NONE),
        registration(2, reviewed(null)),
      ])
      expect(times.get(1)).toEqual(scheduled("08:00", "10:00"))
      expect(times.get(2)).toEqual(scheduled("08:00", "10:00"))
    })

    it("takes the longest total time when the durations differ", () => {
      const times = getStudentExamTimes(BEFORE, [
        registration(1, reviewed(50), ["09:00", "10:00"]), // 60 + 30 = 90
        registration(2, NONE, ["09:00", "11:00"]), // 120
      ])
      expect(times.get(1)).toEqual(scheduled("08:30", "10:00"))
      expect(times.get(2)).toEqual(scheduled("08:00", "10:00"))
    })

    it("makes the whole exam to review when one student is to review", () => {
      const times = getStudentExamTimes(BEFORE, [
        registration(1, NONE),
        registration(2, TO_REVIEW),
        registration(3, NONE, [null, null]),
      ])
      expect(times.get(1)).toEqual({ status: "to_review" })
      expect(times.get(2)).toEqual({ status: "to_review" })
      expect(times.get(3)).toEqual({ status: "to_review" })
    })

    it("makes the whole exam unknown when one duration is unknown", () => {
      const times = getStudentExamTimes(BEFORE, [
        registration(1, reviewed(33.33)),
        registration(2, NONE, ["09:15", null]),
      ])
      expect(times.get(1)).toEqual({ status: "unknown_duration" })
      expect(times.get(2)).toEqual({ status: "unknown_duration" })
    })

    it("flags the students when the common end is after the end of the slot", () => {
      const times = getStudentExamTimes(BEFORE, [
        registration(1, reviewed(33.33), ["09:00", "12:00"]), // 180 + 60
        registration(2, NONE, ["09:00", "12:00"]),
      ])
      expect(times.get(1)).toEqual(scheduled("08:00", "12:00"))
      expect(times.get(2)).toEqual(scheduled("09:00", "12:00"))
      const longer = getStudentExamTimes(BEFORE, [
        registration(1, reviewed(50), ["09:00", "12:00"]),
        registration(2, NONE, ["09:00", "12:00"]),
      ])
      expect(longer.get(1)).toEqual(scheduled("08:00", "12:30", true))
      expect(longer.get(2)).toEqual(scheduled("09:30", "12:30", true))
    })
  })
})
