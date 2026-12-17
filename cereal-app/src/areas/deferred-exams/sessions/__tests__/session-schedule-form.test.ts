import { describe, expect, it } from "vitest"

import {
  type DaySlotsForm,
  getDefaultExamSlot,
  getSlotsFormError,
  toDaySlots,
  toDaySlotsForm,
} from "@/areas/deferred-exams/sessions/utils/session-schedule-form"
import { type DeferredSessionDaySlot } from "@/areas/deferred-exams/shared/types/deferred-session"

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

const EMPTY = {
  enabled: false,
  start_time: "",
  end_time: "",
  extra_time_placement: "",
} as const

describe("toDaySlotsForm", () => {
  it("leaves both slots unchecked and empty without saved slot", () => {
    expect(toDaySlotsForm([])).toEqual({ morning: EMPTY, afternoon: EMPTY })
  })

  it("checks and fills the saved slots", () => {
    expect(toDaySlotsForm([AFTERNOON])).toEqual({
      morning: EMPTY,
      afternoon: {
        enabled: true,
        start_time: "13:15",
        end_time: "17:15",
        extra_time_placement: "after",
      },
    })
  })

  it("is the inverse of toDaySlots", () => {
    expect(toDaySlots(toDaySlotsForm([MORNING, AFTERNOON]))).toEqual([
      MORNING,
      AFTERNOON,
    ])
  })
})

describe("toDaySlots", () => {
  it("keeps only the checked slots, morning first", () => {
    const form: DaySlotsForm = {
      morning: { ...toDaySlotsForm([MORNING]).morning, enabled: false },
      afternoon: toDaySlotsForm([AFTERNOON]).afternoon,
    }
    expect(toDaySlots(form)).toEqual([AFTERNOON])
  })
})

describe("getSlotsFormError", () => {
  it("accepts checked slots whose rule is chosen", () => {
    expect(getSlotsFormError(toDaySlotsForm([MORNING, AFTERNOON]))).toBeNull()
  })

  it("ignores the rule of an unchecked slot", () => {
    expect(getSlotsFormError(toDaySlotsForm([]))).toBeNull()
  })

  it("requires the rule of a checked slot", () => {
    const form = toDaySlotsForm([MORNING])
    form.afternoon = { ...form.afternoon, enabled: true }
    expect(getSlotsFormError(form)).toBe(
      "Choose the extra time rule of the afternoon.",
    )
  })
})

describe("getDefaultExamSlot", () => {
  it("gives the first checked slot", () => {
    expect(getDefaultExamSlot(toDaySlotsForm([MORNING, AFTERNOON]))).toBe(
      "morning",
    )
    expect(getDefaultExamSlot(toDaySlotsForm([AFTERNOON]))).toBe("afternoon")
  })

  it("gives the morning when no slot is checked", () => {
    expect(getDefaultExamSlot(toDaySlotsForm([]))).toBe("morning")
  })
})
