import { type Row } from "@tanstack/react-table"
import { describe, expect, it } from "vitest"

import { type Exam } from "@/areas/exams/shared/types"
import {
  dateRangeFilter,
  idEqualsFilter,
  NONE,
  numberEqualsFilter,
} from "@/areas/exams/table/components/ColumnFilter"
import { type ExamTableFeatures } from "@/areas/exams/table/components/exam-table-features"

// The filters only read the cell value of the row
const rowWith = (value: unknown) =>
  ({ getValue: () => value }) as unknown as Row<ExamTableFeatures, Exam>

describe("idEqualsFilter", () => {
  it("matches a number id with the selected value (a string)", () => {
    expect(idEqualsFilter(rowWith(3), "service_id", "3")).toBe(true)
  })

  it('keeps only the rows without a value for "None"', () => {
    expect(idEqualsFilter(rowWith(null), "responsible_id", NONE)).toBe(true)
    expect(idEqualsFilter(rowWith(125), "responsible_id", NONE)).toBe(false)
  })
})

describe("numberEqualsFilter", () => {
  it("matches the exact number only", () => {
    expect(numberEqualsFilter(rowWith(12), "nb_pages", " 12 ")).toBe(true)
    expect(numberEqualsFilter(rowWith(120), "nb_pages", "12")).toBe(false)
  })

  it("never keeps a row without a value", () => {
    expect(numberEqualsFilter(rowWith(null), "nb_pages", "0")).toBe(false)
  })
})

describe("dateRangeFilter", () => {
  it("includes both bounds", () => {
    const range = ["2026-01-10", "2026-01-20"]

    expect(dateRangeFilter(rowWith("2026-01-10"), "exam_date", range)).toBe(
      true,
    )
    expect(dateRangeFilter(rowWith("2026-01-20"), "exam_date", range)).toBe(
      true,
    )
    expect(dateRangeFilter(rowWith("2026-01-21"), "exam_date", range)).toBe(
      false,
    )
  })

  it("works with only the end bound", () => {
    expect(
      dateRangeFilter(rowWith("2026-01-15"), "exam_date", ["", "2026-01-10"]),
    ).toBe(false)
  })

  it("removes the exams without a date when a bound is chosen", () => {
    expect(dateRangeFilter(rowWith(null), "exam_date", ["2026-01-10"])).toBe(
      false,
    )
  })

  it("uses the day of a date read from the database", () => {
    // Prisma reads the DATETIME as UTC: midnight UTC is the 15th, even in Zurich
    const fromDatabase = new Date("2026-01-15T00:00:00.000Z")

    expect(
      dateRangeFilter(rowWith(fromDatabase), "exam_date", [
        "2026-01-15",
        "2026-01-15",
      ]),
    ).toBe(true)
  })
})
