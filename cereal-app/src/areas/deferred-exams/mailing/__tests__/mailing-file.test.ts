import { describe, expect, it } from "vitest"
import * as XLSX from "xlsx"

import { type MailingMapping } from "@/areas/deferred-exams/mailing/types"
import {
  getDefaultMapping,
  getMissingFields,
  readMailingFile,
  readMailingRows,
} from "@/areas/deferred-exams/mailing/utils/mailing-file"
import { toXlsx } from "@/lib/files/xlsx"

const HEADERS = [
  "PLACE",
  "ROOM",
  "EMAIL",
  "SCIPER",
  "FIRSTNAME",
  "LASTNAME",
  "COURSE_CODE",
  "COURSE_NAME",
  "DATE",
  "AM/PM",
  "START",
  "END",
]
const ADA = [
  "12",
  "CE 1 3",
  "ada.lovelace@epfl.ch",
  111111,
  "Ada",
  "Lovelace",
  "MATH-101(f)",
  "Analysis I",
  "06.07.2026",
  "AM",
  "08:15",
  "10:15",
]
const ADA_VALUES = {
  email: "ada.lovelace@epfl.ch",
  firstName: "Ada",
  lastName: "Lovelace",
  examCode: "MATH-101(f)",
  examName: "Analysis I",
  room: "CE 1 3",
  examDate: "2026-07-06",
  startTime: "08:15",
  endTime: "10:15",
}

type Cell = string | number | null | XLSX.CellObject

// The cells go through a real xlsx file
function toFile(rows: Cell[][]) {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Sheet")
  return readMailingFile(
    XLSX.write(workbook, { type: "array", bookType: "xlsx" }) as ArrayBuffer,
  )
}

const withCell = (header: string, value: Cell): Cell[] =>
  ADA.map((cell, index) => (HEADERS[index] === header ? value : cell))

const readRows = (rows: Cell[][]) => {
  const file = toFile([HEADERS, ...rows])
  return readMailingRows(file, getDefaultMapping(file.columns))
}

describe("readMailingFile", () => {
  it("lists every column of the file with its first value", () => {
    const { columns } = toFile([
      ["Salle", "EMAIL"],
      [null, "ada@epfl.ch"],
      ["CE 1 3", "alan@epfl.ch"],
    ])

    expect(columns).toEqual([
      { index: 0, header: "Salle", label: "Salle", sample: "CE 1 3" },
      { index: 1, header: "EMAIL", label: "EMAIL", sample: "ada@epfl.ch" },
    ])
  })

  it("gives the letter of the columns without title or used twice", () => {
    const { columns } = toFile([
      ["ROOM", null, "Room", null, "EMAIL"],
      ["CE 1 3", "note", "CE 1 4", null, "ada@epfl.ch"],
    ])

    // The column D has no title nor value
    expect(columns.map(({ label }) => label)).toEqual([
      "ROOM (A)",
      "Column B",
      "Room (C)",
      "EMAIL",
    ])
  })

  it("gives no column for an empty sheet", () => {
    expect(toFile([]).columns).toEqual([])
  })
})

describe("getDefaultMapping", () => {
  it("selects the columns of the export of the day", () => {
    const mapping = getDefaultMapping(toFile([HEADERS, ADA]).columns)

    expect(mapping).toEqual({
      email: 2,
      firstName: 4,
      lastName: 5,
      examCode: 6,
      examName: 7,
      room: 1,
      examDate: 8,
      startTime: 10,
      endTime: 11,
    })
    expect(getMissingFields(mapping)).toEqual([])
  })

  it("ignores the case and the spaces around the titles", () => {
    expect(getDefaultMapping(toFile([[" Room "]]).columns).room).toBe(0)
  })

  it("selects nothing when the column does not exist or exists twice", () => {
    const mapping = getDefaultMapping(
      toFile([["Salle", "EMAIL", "EMAIL"]]).columns,
    )

    expect(mapping.room).toBeNull()
    expect(mapping.email).toBeNull()
    expect(getMissingFields(mapping)).toHaveLength(9)
  })
})

describe("readMailingRows", () => {
  it("reads the file of the export of the day", async () => {
    const blob = await toXlsx([HEADERS, ADA as string[]], "Deferred exams")
    const file = readMailingFile(await blob.arrayBuffer())

    expect(readMailingRows(file, getDefaultMapping(file.columns))).toEqual([
      { rowNumber: 2, values: ADA_VALUES, errors: [] },
    ])
  })

  it("reads the dates and times changed by Excel into numbers", () => {
    const row = ADA.map((cell, index): Cell => {
      if (HEADERS[index] === "DATE") {
        return { t: "n", v: 46209, z: "dd.mm.yyyy" }
      }
      if (HEADERS[index] === "START") return { t: "n", v: 8.25 / 24, z: "h:mm" }
      if (HEADERS[index] === "END") return { t: "n", v: 10.25 / 24, z: "h:mm" }
      return cell
    })

    expect(readRows([row])[0]).toMatchObject({ values: ADA_VALUES, errors: [] })
  })

  it("uses the columns chosen by the admin", () => {
    const file = toFile([
      ["Salle", ...HEADERS],
      ["BC 01", ...ADA],
    ])
    const mapping: MailingMapping = {
      ...getDefaultMapping(file.columns),
      room: 0,
    }

    expect(readMailingRows(file, mapping)[0].values.room).toBe("BC 01")
  })

  it("tells which values are missing or cannot be read", () => {
    const rows = readRows([
      withCell("ROOM", null),
      withCell("START", "TO REVIEW"),
      withCell("EMAIL", { t: "e", v: 42, w: "#N/A" }),
    ])

    expect(rows.map(({ errors }) => errors)).toEqual([
      ["Room is missing."],
      ['Start time cannot be read: "TO REVIEW".'],
      ['Student email cannot be read: "#N/A".'],
    ])
    expect(rows[1].values.startTime).toBe("")
  })

  it("skips the empty rows and keeps the row numbers of Excel", () => {
    const rows = readRows([ADA, [null, " "], ADA])

    expect(rows.map(({ rowNumber }) => rowNumber)).toEqual([2, 4])
  })

  it("puts the texts on one line", () => {
    const [row] = readRows([withCell("COURSE_NAME", "Analysis\r\n  I ")])

    expect(row.values.examName).toBe("Analysis I")
  })
})
