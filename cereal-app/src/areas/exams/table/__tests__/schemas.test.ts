import { describe, expect, it } from "vitest"

import { examChangesSchema } from "@/areas/exams/table/schemas"

describe("examChangesSchema", () => {
  it("accepts a single changed field", () => {
    expect(examChangesSchema.parse({ nb_students: 120 })).toEqual({
      nb_students: 120,
    })
  })

  it("accepts emptied values", () => {
    expect(
      examChangesSchema.safeParse({
        exam_date: null,
        nb_pages: null,
        responsible_id: null,
        remark: "",
      }).success,
    ).toBe(true)
  })

  it("refuses a field that is not editable in the table", () => {
    expect(examChangesSchema.safeParse({ code: "CS-101" }).success).toBe(false)
  })

  it.each([
    [{ nb_students: -1 }, "The number of students can't be negative."],
    [{ nb_pages: 1.5 }, "The number of pages must be a whole number."],
    [{ nb_students: Number.NaN }, "The number of students must be a number."],
    [{ exam_date: "18.12.2026" }, "Please enter a valid exam date."],
    [{ service_id: 0 }, "Please choose a valid service."],
  ])("refuses %o with a message for the admin", (changes, message) => {
    expect(examChangesSchema.safeParse(changes).error?.issues[0].message).toBe(
      message,
    )
  })
})
