import { describe, expect, it } from "vitest"

import {
  getDayScheduleError,
  getSessionScheduleError,
} from "@/areas/deferred-exams/sessions/utils/session-schedule"
import {
  type DeferredExamSlot,
  type DeferredSessionDaySlot,
} from "@/areas/deferred-exams/shared/types/deferred-session"

const MORNING: DeferredSessionDaySlot = {
  slot: "morning",
  start_time: "08:00",
  end_time: "12:00",
  extra_time_placement: "before",
}

const AFTERNOON: DeferredSessionDaySlot = {
  slot: "afternoon",
  start_time: "13:15",
  end_time: "17:15",
  extra_time_placement: "after",
}

describe("getDayScheduleError", () => {
  it("accepts a morning only, an afternoon only or both", () => {
    expect(
      getDayScheduleError({ slots: [MORNING], examSlots: ["morning"] }),
    ).toBeNull()
    expect(
      getDayScheduleError({ slots: [AFTERNOON], examSlots: ["afternoon"] }),
    ).toBeNull()
    expect(
      getDayScheduleError({
        slots: [MORNING, AFTERNOON],
        examSlots: ["morning", "afternoon", "morning"],
      }),
    ).toBeNull()
  })

  it("accepts a day without exam", () => {
    expect(getDayScheduleError({ slots: [MORNING], examSlots: [] })).toBeNull()
  })

  it("requires at least one slot", () => {
    expect(getDayScheduleError({ slots: [], examSlots: [] })).toBe(
      "Choose the morning, the afternoon or both.",
    )
  })

  it("rejects an unknown slot", () => {
    expect(
      getDayScheduleError({
        slots: [{ ...MORNING, slot: "evening" as "morning" }],
        examSlots: [],
      }),
    ).toBe("Unknown slot.")
  })

  it("rejects a slot given twice", () => {
    expect(
      getDayScheduleError({ slots: [MORNING, MORNING], examSlots: [] }),
    ).toBe("The same slot is given more than once.")
  })

  it("rejects a time that is not HH:MM", () => {
    expect(
      getDayScheduleError({
        slots: [{ ...MORNING, start_time: "" }],
        examSlots: [],
      }),
    ).toBe("The morning start time is not valid.")
    expect(
      getDayScheduleError({
        slots: [{ ...AFTERNOON, end_time: "25:00" }],
        examSlots: [],
      }),
    ).toBe("The afternoon end time is not valid.")
  })

  it("requires the slot to end after it starts", () => {
    expect(
      getDayScheduleError({
        slots: [{ ...MORNING, end_time: "08:00" }],
        examSlots: [],
      }),
    ).toBe("Morning must end after it starts.")
    expect(
      getDayScheduleError({
        slots: [{ ...AFTERNOON, start_time: "18:00" }],
        examSlots: [],
      }),
    ).toBe("Afternoon must end after it starts.")
  })

  it("rejects an unknown extra time rule", () => {
    expect(
      getDayScheduleError({
        slots: [{ ...MORNING, extra_time_placement: "during" as "before" }],
        examSlots: [],
      }),
    ).toBe("The extra time rule of the morning is not valid.")
  })

  it("requires the morning to end before the afternoon starts", () => {
    expect(
      getDayScheduleError({
        slots: [MORNING, { ...AFTERNOON, start_time: "11:30" }],
        examSlots: [],
      }),
    ).toBe("The morning must end before the afternoon starts.")
  })

  it("accepts an afternoon that starts when the morning ends", () => {
    expect(
      getDayScheduleError({
        slots: [MORNING, { ...AFTERNOON, start_time: "12:00" }],
        examSlots: [],
      }),
    ).toBeNull()
  })

  it("rejects an exam planned in a slot that is not chosen", () => {
    expect(
      getDayScheduleError({ slots: [MORNING], examSlots: ["afternoon"] }),
    ).toBe(
      "An exam is planned in the afternoon, which is not chosen for this day.",
    )
    expect(
      getDayScheduleError({ slots: [AFTERNOON], examSlots: ["morning"] }),
    ).toBe(
      "An exam is planned in the morning, which is not chosen for this day.",
    )
  })
})

describe("getSessionScheduleError", () => {
  const day = (
    date: string,
    slots: DeferredSessionDaySlot[],
    examSlots: DeferredExamSlot[],
  ) => ({
    date: new Date(date),
    slots,
    exams: examSlots.map((slot) => ({
      exam_code: "CS-101",
      exam_name: "Programming",
      teachers: [],
      slot,
    })),
  })

  it("accepts a session whose days are all valid", () => {
    expect(
      getSessionScheduleError([
        day("2026-07-06", [MORNING], ["morning"]),
        day("2026-07-07", [MORNING, AFTERNOON], ["afternoon"]),
      ]),
    ).toBeNull()
  })

  it("accepts a session without day", () => {
    expect(getSessionScheduleError([])).toBeNull()
  })

  it("gives the first error with the date of its day", () => {
    expect(
      getSessionScheduleError([
        day("2026-07-06", [MORNING], ["morning"]),
        day("2026-07-07", [MORNING], ["afternoon"]),
        day("2026-07-08", [], []),
      ]),
    ).toBe(
      "2026-07-07: An exam is planned in the afternoon, which is not chosen for this day.",
    )
  })
})
