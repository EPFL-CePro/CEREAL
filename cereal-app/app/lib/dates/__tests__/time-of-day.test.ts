import { describe, expect, it } from "vitest"

import {
  formatTimeOfDay,
  normalizeTimeOfDay,
  parseTimeOfDay,
} from "@/app/lib/dates/time-of-day"

describe("parseTimeOfDay", () => {
  it("gives the minutes since midnight", () => {
    expect(parseTimeOfDay("00:00")).toBe(0)
    expect(parseTimeOfDay("08:15")).toBe(495)
    expect(parseTimeOfDay("23:59")).toBe(1439)
  })

  it.each([
    "",
    "8:15",
    "08:5",
    "24:00",
    "12:60",
    "08h15",
    " 08:15",
    "08:15:00",
  ])("rejects %j", (value) => {
    expect(parseTimeOfDay(value)).toBeNull()
  })
})

describe("formatTimeOfDay", () => {
  it("writes the time HH:MM", () => {
    expect(formatTimeOfDay(0)).toBe("00:00")
    expect(formatTimeOfDay(495)).toBe("08:15")
    expect(formatTimeOfDay(1439)).toBe("23:59")
  })

  it("is the inverse of parseTimeOfDay", () => {
    expect(formatTimeOfDay(parseTimeOfDay("13:05")!)).toBe("13:05")
  })
})

describe("normalizeTimeOfDay", () => {
  it.each([
    ["08:15", "08:15"],
    ["8:15", "08:15"],
    ["815", "08:15"],
    ["0815", "08:15"],
    ["1315", "13:15"],
    ["8", "08:00"],
    ["13", "13:00"],
    [" 8:15 ", "08:15"],
  ])("writes %j as %j", (typed, expected) => {
    expect(normalizeTimeOfDay(typed)).toBe(expected)
  })

  it.each(["", "25:00", "2500", "8:5", "12:60", "8:15pm", "12345"])(
    "gives %j back unchanged",
    (typed) => {
      expect(normalizeTimeOfDay(typed)).toBe(typed)
    },
  )
})
