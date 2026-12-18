import { describe, expect, it } from "vitest"
import * as XLSX from "xlsx"

import { type XlsxCell, toXlsx } from "@/lib/files/xlsx"

// Reads the file back, as Excel would open it
async function readBack(blob: Blob) {
  const workbook = XLSX.read(await blob.arrayBuffer(), {
    cellDates: true,
    cellNF: true,
  })
  const sheetName = workbook.SheetNames[0]
  return { workbook, sheetName, sheet: workbook.Sheets[sheetName] }
}

describe("toXlsx", () => {
  it("returns an XLSX Blob", async () => {
    const blob = await toXlsx([["A"]], "Sheet")

    expect(blob.type).toBe(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    )
    expect(blob.size).toBeGreaterThan(0)
  })

  it("writes one sheet with the header and the rows in order", async () => {
    const rows: XlsxCell[][] = [
      ["Code", "Nom"],
      ["CS-101", "Programmation"],
      ["MATH-210", "Analyse III"],
    ]
    const { workbook, sheet } = await readBack(await toXlsx(rows, "Examens"))

    expect(workbook.SheetNames).toEqual(["Examens"])
    expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual(rows)
  })

  it("writes numbers as number cells", async () => {
    const { sheet } = await readBack(await toXlsx([[245, -1.5, 0]], "Sheet"))

    expect(sheet.A1).toMatchObject({ t: "n", v: 245 })
    expect(sheet.B1).toMatchObject({ t: "n", v: -1.5 })
    expect(sheet.C1).toMatchObject({ t: "n", v: 0 })
  })

  it("writes dates as date cells shown as dd/mm/yyyy", async () => {
    const date = new Date(2026, 0, 15)
    const { sheet } = await readBack(await toXlsx([[date]], "Sheet"))

    expect(sheet.A1.t).toBe("d")
    expect(sheet.A1.z).toBe("dd/mm/yyyy")
    expect((sheet.A1.v as Date).toISOString().slice(0, 10)).toBe("2026-01-15")
  })

  it("never writes a text as a formula", async () => {
    const { sheet } = await readBack(
      await toXlsx([["=1+1", "+SUM(A1)", "-2", "@cmd"]], "Sheet"),
    )

    for (const address of ["A1", "B1", "C1", "D1"]) {
      expect(sheet[address].t).toBe("s")
      expect(sheet[address].f).toBeUndefined()
    }
    expect(sheet.A1.v).toBe("=1+1")
  })

  it("keeps accents and line breaks in the text", async () => {
    const { sheet } = await readBack(
      await toXlsx([["Émilie Gärtner", "line 1\nline 2"]], "Sheet"),
    )

    expect(sheet.A1.v).toBe("Émilie Gärtner")
    expect(sheet.B1.v).toBe("line 1\nline 2")
  })

  it("cuts the sheet name to the 31 characters allowed by Excel", async () => {
    const { sheetName } = await readBack(await toXlsx([["A"]], "x".repeat(40)))

    expect(sheetName).toBe("x".repeat(31))
  })

  it("writes an empty sheet when there are no rows", async () => {
    const { workbook, sheet } = await readBack(await toXlsx([], "Empty"))

    expect(workbook.SheetNames).toEqual(["Empty"])
    expect(XLSX.utils.sheet_to_json(sheet, { header: 1 })).toEqual([])
  })
})
