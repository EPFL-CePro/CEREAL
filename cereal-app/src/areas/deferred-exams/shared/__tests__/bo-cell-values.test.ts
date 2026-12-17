// @vitest-environment node
import { describe, expect, it } from "vitest"

import {
  describeBOCell,
  isEmptyBOCell,
  parseBODate,
  parseBOTime,
} from "@/areas/deferred-exams/shared/utils/bo-cell-values"

import type * as XLSX from "xlsx"

const SYSTEM_1900 = { date1904: false }
const SYSTEM_1904 = { date1904: true }

// 15.12.2026 as an Excel serial number (1900 date system)
const SERIAL_15_12_2026 = 46371
const ISO_15_12_2026 = "2026-12-15T00:00:00.000Z"

const text = (v: string): XLSX.CellObject => ({ t: "s", v })
const num = (v: number, z?: string): XLSX.CellObject => ({ t: "n", v, z })

describe("isEmptyBOCell", () => {
  it.each<[string, XLSX.CellObject | undefined]>([
    ["no cell", undefined],
    ["a stub cell", { t: "z" }],
    ["an empty text", text("")],
    ["a text of spaces", text("   ")],
    ["a cell without value", { t: "s", v: undefined }],
  ])("is true for %s", (_label, cell) => {
    expect(isEmptyBOCell(cell)).toBe(true)
  })

  it.each<[string, XLSX.CellObject]>([
    ["a text", text("x")],
    ["zero", num(0)],
    ["false", { t: "b", v: false }],
    ["an error", { t: "e", v: 42 }],
  ])("is false for %s", (_label, cell) => {
    expect(isEmptyBOCell(cell)).toBe(false)
  })
})

describe("describeBOCell", () => {
  it("gives the formatted text when there is one", () => {
    expect(describeBOCell({ t: "n", v: 46371, w: "15/12/2026" })).toBe(
      "15/12/2026",
    )
  })

  it("gives the raw value otherwise", () => {
    expect(describeBOCell(num(46371))).toBe("46371")
    expect(describeBOCell(undefined)).toBe("")
  })
})

describe("parseBODate", () => {
  describe("Excel numbers", () => {
    it.each([
      ["a date format", "dd/mm/yyyy"],
      ["a regional date format", "[$-100C]dd.mm.yyyy"],
      ["the General format", "General"],
      ["the text format", "@"],
      ["no format", undefined],
    ])("reads a serial number with %s", (_label, format) => {
      expect(parseBODate(num(SERIAL_15_12_2026, format), SYSTEM_1900)).toBe(
        ISO_15_12_2026,
      )
    })

    it("keeps only the day of a date with a time", () => {
      expect(
        parseBODate(
          num(SERIAL_15_12_2026 + 0.9, "dd/mm/yyyy hh:mm"),
          SYSTEM_1900,
        ),
      ).toBe(ISO_15_12_2026)
    })

    it("reads the 1904 date system of Excel for Mac", () => {
      expect(
        parseBODate(num(SERIAL_15_12_2026 - 1462, "dd/mm/yyyy"), SYSTEM_1904),
      ).toBe(ISO_15_12_2026)
    })

    it("reads a number written as YYYYMMDD", () => {
      expect(parseBODate(num(20261215), SYSTEM_1900)).toBe(ISO_15_12_2026)
    })

    it.each([
      ["a time alone (year 1900)", 0.385416],
      ["a small number (year 1900)", 12],
      ["a number after 2100", 80000],
      ["a negative number", -5],
      ["an impossible YYYYMMDD", 20261315],
      ["NaN", Number.NaN],
    ])("refuses %s", (_label, value) => {
      expect(parseBODate(num(value), SYSTEM_1900)).toBeNull()
    })
  })

  describe("texts", () => {
    it.each([
      "15/12/2026",
      "15.12.2026",
      "15-12-2026",
      "15/12/26",
      "15.12.26",
      " 15/12/2026 ",
      "15 / 12 / 2026",
      "2026-12-15",
      "2026/12/15",
      "2026.12.15",
      "20261215",
      "15/12/2026 09:15",
      "15.12.2026 9h15",
      "15/12/2026 00:00:00",
      "2026-12-15T09:15:00",
      "2026-12-15 09:15",
      "2026-12-15T09:15:00.000+01:00",
    ])("reads %j", (value) => {
      expect(parseBODate(text(value), SYSTEM_1900)).toBe(ISO_15_12_2026)
    })

    it("adds the zeros left out", () => {
      expect(parseBODate(text("5.1.2027"), SYSTEM_1900)).toBe(
        "2027-01-05T00:00:00.000Z",
      )
    })

    it("reads an instant with a UTC offset in Zurich time", () => {
      // Midnight in Zurich, written in UTC: still the 15th, not the 14th
      expect(parseBODate(text("2026-12-14T23:00:00Z"), SYSTEM_1900)).toBe(
        ISO_15_12_2026,
      )
      // Summer time (UTC+2)
      expect(parseBODate(text("2026-06-14T22:30:00Z"), SYSTEM_1900)).toBe(
        "2026-06-15T00:00:00.000Z",
      )
    })

    it("reads the 29th of February of a leap year only", () => {
      expect(parseBODate(text("29.02.2028"), SYSTEM_1900)).toBe(
        "2028-02-29T00:00:00.000Z",
      )
      expect(parseBODate(text("29.02.2027"), SYSTEM_1900)).toBeNull()
    })

    it.each([
      ["a month first date (no guess)", "12/15/2026"],
      ["an impossible date", "31.02.2026"],
      ["a month 13", "01.13.2026"],
      ["mixed separators", "15/12-2026"],
      ["mixed separators, year first", "2026/12-15"],
      ["a year first date with the day before the month", "2026-15-12"],
      ["a date without year", "15.12"],
      ["a time alone", "09:15"],
      ["a year before 2000", "15.12.1999"],
      ["a date with an invalid time", "15.12.2026 25:00"],
      ["a month name", "15 décembre 2026"],
      ["extra text", "15.12.2026 (reporté)"],
      ["a word", "TBD"],
    ])("refuses %s: %j", (_label, value) => {
      expect(parseBODate(text(value), SYSTEM_1900)).toBeNull()
    })
  })

  it("reads a JS date cell", () => {
    expect(
      parseBODate({ t: "d", v: new Date(2026, 11, 15, 9, 15) }, SYSTEM_1900),
    ).toBe(ISO_15_12_2026)
  })

  it.each<[string, XLSX.CellObject | undefined]>([
    ["no cell", undefined],
    ["an empty text", text("  ")],
    ["a boolean", { t: "b", v: true }],
    ["an error", { t: "e", v: 7, w: "#DIV/0!" }],
    ["an invalid JS date", { t: "d", v: new Date("invalid") }],
  ])("gives null for %s", (_label, cell) => {
    expect(parseBODate(cell, SYSTEM_1900)).toBeNull()
  })
})

describe("parseBOTime", () => {
  describe("Excel numbers", () => {
    it.each([
      ["a time format", "hh:mm"],
      ["the General format", "General"],
      ["no format", undefined],
    ])("reads a fraction of a day with %s", (_label, format) => {
      expect(parseBOTime(num(9.25 / 24, format), SYSTEM_1900)).toBe("09:15")
    })

    it.each([
      [0, "00:00"],
      [12.75 / 24, "12:45"],
      [(23 * 60 + 59) / 1440, "23:59"],
    ])("reads %d as %s", (value, expected) => {
      expect(parseBOTime(num(value), SYSTEM_1900)).toBe(expected)
    })

    it("rounds a stored time to the minute", () => {
      // 09:15 as Excel stores it: 0.38541666666666669
      expect(parseBOTime(num(0.38541666666666669), SYSTEM_1900)).toBe("09:15")
      expect(parseBOTime(num(0.385416), SYSTEM_1900)).toBe("09:15")
    })

    it("reads the time of a date with a time", () => {
      expect(
        parseBOTime(
          num(SERIAL_15_12_2026 + 9.25 / 24, "dd/mm/yyyy hh:mm"),
          SYSTEM_1900,
        ),
      ).toBe("09:15")
    })

    it.each([
      ["a whole date, without time", SERIAL_15_12_2026],
      ["a number of hours", 9],
      ["a time written 915", 915],
      ["a negative number", -0.5],
      ["a date with a time out of range", 3_000_000.5],
    ])("refuses %s", (_label, value) => {
      expect(parseBOTime(num(value), SYSTEM_1900)).toBeNull()
    })
  })

  describe("texts", () => {
    it.each([
      ["09:15", "09:15"],
      ["9:15", "09:15"],
      [" 09:15 ", "09:15"],
      ["09:15:00", "09:15"],
      ["09:15:59.5", "09:15"],
      ["9.15", "09:15"],
      ["9h15", "09:15"],
      ["9H15", "09:15"],
      ["9 h 15", "09:15"],
      ["9h", "09:00"],
      ["10.11.12", "10:11"],
      ["00:00", "00:00"],
      ["23:59", "23:59"],
      ["15/12/2026 09:15", "09:15"],
      ["2026-12-15T09:15:00", "09:15"],
      ["2026-12-15T08:15:00Z", "09:15"],
      ["2026-07-15T07:15:00Z", "09:15"],
      ["2026-12-15T09:15:00+01:00", "09:15"],
      ["2026-12-15T09:15:00+0100", "09:15"],
    ])("reads %j as %s", (value, expected) => {
      expect(parseBOTime(text(value), SYSTEM_1900)).toBe(expected)
    })

    it.each([
      ["24:00", "24:00"],
      ["minutes over 59", "09:60"],
      ["hours only", "9"],
      ["a time without separator", "0915"],
      ["a date without time", "15/12/2026"],
      ["a decimal number of hours", "9.5"],
      ["am/pm", "9:15 AM"],
      ["a word", "matin"],
    ])("refuses %s: %j", (_label, value) => {
      expect(parseBOTime(text(value), SYSTEM_1900)).toBeNull()
    })
  })

  it("reads a JS date cell", () => {
    expect(
      parseBOTime({ t: "d", v: new Date(2026, 11, 15, 9, 15) }, SYSTEM_1900),
    ).toBe("09:15")
  })

  it.each<[string, XLSX.CellObject | undefined]>([
    ["no cell", undefined],
    ["an empty text", text("")],
    ["a boolean", { t: "b", v: true }],
  ])("gives null for %s", (_label, cell) => {
    expect(parseBOTime(cell, SYSTEM_1900)).toBeNull()
  })
})
