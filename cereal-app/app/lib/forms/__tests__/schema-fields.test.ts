import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { futureDate, numericId, sciper } from "@/app/lib/forms/schema-fields"

// Error message, or undefined when the value is valid
function errorOf(
  schema: { safeParse: (v: unknown) => unknown },
  value: unknown,
) {
  const result = schema.safeParse(value) as {
    error?: { issues: { message: string }[] }
  }
  return result.error?.issues[0]?.message
}

describe("futureDate", () => {
  const examDate = futureDate("an exam date")

  // Today is Wednesday 14 October 2026
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] })
    vi.setSystemTime(new Date(2026, 9, 14, 10, 0))
  })
  afterEach(() => {
    vi.useRealTimers()
  })

  it("accepts a date after today", () => {
    expect(errorOf(examDate, "2026-10-15")).toBeUndefined()
  })

  it.each(["2026-10-14", "2026-10-13"])("rejects %s (not after today)", (d) => {
    expect(errorOf(examDate, d)).toBe("The an exam date must be after today.")
  })

  it.each(["", "15.10.2026", undefined])(
    "asks to select a date when the value is %j",
    (value) => {
      expect(errorOf(examDate, value)).toBe("Please select an exam date.")
    },
  )
})

describe("numericId", () => {
  const financialCenter = numericId(4, "Insert a correct financial center.")

  it.each(["1234", " 1234 ", 1234])("accepts %j", (value) => {
    expect(errorOf(financialCenter, value)).toBeUndefined()
  })

  it.each(["123", "12345", "FC12", "", 0, -5, 12.5, null])(
    "rejects %j with the given message",
    (value) => {
      expect(errorOf(financialCenter, value)).toBe(
        "Insert a correct financial center.",
      )
    },
  )
})

describe("sciper", () => {
  const contact = sciper("Please select a contact.")

  it.each(["123456", 123456])("accepts %j", (value) => {
    expect(errorOf(contact, value)).toBeUndefined()
  })

  it.each(["12345", "1234567", undefined])("rejects %j", (value) => {
    expect(errorOf(contact, value)).toBe("Please select a contact.")
  })
})
