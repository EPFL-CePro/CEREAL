export type XlsxCell = string | number | Date

const MAX_COLUMN_WIDTH = 60

// Characters of the cell once shown in Excel
const cellWidth = (cell: XlsxCell) =>
  cell instanceof Date ? 10 : String(cell).length

/* XLSX file (one sheet) of the given rows, header included. Numbers and dates
are real cells, text is never read as a formula. xlsx is loaded on demand: it
is heavy and only needed for the export. */
export async function toXlsx(
  rows: XlsxCell[][],
  sheetName: string,
): Promise<Blob> {
  const XLSX = await import("xlsx")
  const sheet = XLSX.utils.aoa_to_sheet(rows, {
    cellDates: true,
    dateNF: "dd/mm/yyyy",
  })
  sheet["!cols"] = (rows[0] ?? []).map((_, column) => ({
    wch: Math.min(
      MAX_COLUMN_WIDTH,
      Math.max(...rows.map((row) => cellWidth(row[column] ?? ""))) + 2,
    ),
  }))

  const workbook = XLSX.utils.book_new()
  // Excel refuses sheet names longer than 31 characters
  XLSX.utils.book_append_sheet(workbook, sheet, sheetName.slice(0, 31))
  const data: ArrayBuffer = XLSX.write(workbook, {
    type: "array",
    bookType: "xlsx",
  })
  return new Blob([data], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
}
