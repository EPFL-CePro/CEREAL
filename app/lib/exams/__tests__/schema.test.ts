import { describe, expect, it } from "vitest"

import { examChangesSchema } from "@/app/lib/exams/schema"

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
    { nb_students: -1 },
    { nb_pages: 1.5 },
    { nb_students: Number.NaN },
    { exam_date: "18.12.2026" },
    { service_id: 0 },
  ])("refuses the invalid value %o", (changes) => {
    expect(examChangesSchema.safeParse(changes).success).toBe(false)
  })
})
