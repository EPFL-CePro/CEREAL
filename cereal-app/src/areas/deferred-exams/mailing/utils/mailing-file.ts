import * as XLSX from "xlsx"

import {
  type MailingColumn,
  type MailingField,
  type MailingMapping,
  type MailingRow,
  type MailingValues,
} from "@/areas/deferred-exams/mailing/types"
import {
  describeBOCell,
  isEmptyBOCell,
  parseBODate,
  parseBOTime,
} from "@/areas/deferred-exams/shared/utils/bo-cell-values"

/* Reads the xlsx file uploaded by the admin: its columns, then its rows once a
column is chosen for each data. The first row of the first sheet holds the
titles of the columns. */

type Field = {
  label: string
  defaultHeader: string // Title of the column in the export of the day
}

// In the order of the form
export const MAILING_FIELDS: Record<MailingField, Field> = {
  email: { label: "Student email", defaultHeader: "EMAIL" },
  firstName: { label: "First name", defaultHeader: "FIRSTNAME" },
  lastName: { label: "Last name", defaultHeader: "LASTNAME" },
  examCode: { label: "Exam code", defaultHeader: "COURSE_CODE" },
  examName: { label: "Exam name", defaultHeader: "COURSE_NAME" },
  room: { label: "Room", defaultHeader: "ROOM" },
  examDate: { label: "Date of the deferred exam", defaultHeader: "DATE" },
  startTime: { label: "Start time", defaultHeader: "START" },
  endTime: { label: "End time", defaultHeader: "END" },
}

export const MAILING_FIELD_NAMES = Object.keys(MAILING_FIELDS) as MailingField[]

export type MailingFile = {
  sheet: XLSX.WorkSheet
  date1904: boolean
  columns: MailingColumn[]
}

// On one line: a line break would break the subject of the email
const cellText = (cell: XLSX.CellObject | undefined) =>
  isEmptyBOCell(cell) ? "" : describeBOCell(cell).replace(/\s+/g, " ").trim()

const getCell = (
  sheet: XLSX.WorkSheet,
  row: number,
  column: number,
): XLSX.CellObject | undefined =>
  sheet[XLSX.utils.encode_cell({ r: row, c: column })]

const getRange = (sheet: XLSX.WorkSheet) =>
  sheet["!ref"] ? XLSX.utils.decode_range(sheet["!ref"]) : null

const normalizeHeader = (header: string) => header.trim().toUpperCase()

function getColumns(sheet: XLSX.WorkSheet): MailingColumn[] {
  const range = getRange(sheet)
  if (!range) return []

  const columns: Omit<MailingColumn, "label">[] = []
  for (let index = range.s.c; index <= range.e.c; index++) {
    const header = cellText(getCell(sheet, range.s.r, index))
    let sample = ""
    for (let row = range.s.r + 1; row <= range.e.r && !sample; row++) {
      sample = cellText(getCell(sheet, row, index))
    }
    // A column without title nor value is not really there
    if (header || sample) columns.push({ index, header, sample })
  }

  return columns.map((column) => {
    const letter = XLSX.utils.encode_col(column.index)
    const isUsedTwice =
      columns.filter(
        ({ header }) =>
          normalizeHeader(header) === normalizeHeader(column.header),
      ).length > 1
    let label = column.header
    if (!column.header) label = `Column ${letter}`
    else if (isUsedTwice) label = `${column.header} (${letter})`
    return { ...column, label }
  })
}

// Throws when the file cannot be read. No column when the first sheet is empty.
export function readMailingFile(data: ArrayBuffer): MailingFile {
  const workbook = XLSX.read(data, { cellNF: true })
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  return {
    sheet,
    date1904: workbook.Workbook?.WBProps?.date1904 ?? false,
    columns: getColumns(sheet),
  }
}

/* Column selected at first for each data: the one titled as in the export of
the day, whatever the case. Nothing is guessed when there is none, or more than
one. */
export function getDefaultMapping(columns: MailingColumn[]): MailingMapping {
  const findColumn = (field: MailingField) => {
    const matches = columns.filter(
      ({ header }) =>
        normalizeHeader(header) === MAILING_FIELDS[field].defaultHeader,
    )
    return matches.length === 1 ? matches[0].index : null
  }
  return Object.fromEntries(
    MAILING_FIELD_NAMES.map((field) => [field, findColumn(field)]),
  ) as MailingMapping
}

// Data without a column: the rows cannot be read yet
export function getMissingFields(mapping: MailingMapping): MailingField[] {
  return MAILING_FIELD_NAMES.filter((field) => mapping[field] === null)
}

function readValue(
  field: MailingField,
  cell: XLSX.CellObject | undefined,
  date1904: boolean,
): string {
  // Formula in error (#N/A, #REF!...)
  if (cell?.t === "e") return ""
  switch (field) {
    case "examDate":
      return parseBODate(cell, { date1904 })?.slice(0, 10) ?? ""
    case "startTime":
    case "endTime":
      return parseBOTime(cell, { date1904 }) ?? ""
    default:
      return cellText(cell)
  }
}

// Rows of the file with the chosen columns, without the empty ones
export function readMailingRows(
  { sheet, date1904, columns }: MailingFile,
  mapping: MailingMapping,
): MailingRow[] {
  const range = getRange(sheet)
  if (!range) return []

  const rows: MailingRow[] = []
  for (let row = range.s.r + 1; row <= range.e.r; row++) {
    if (columns.every(({ index }) => !cellText(getCell(sheet, row, index)))) {
      continue
    }

    const errors: string[] = []
    const values = {} as MailingValues
    for (const field of MAILING_FIELD_NAMES) {
      const column = mapping[field]
      const cell = column === null ? undefined : getCell(sheet, row, column)
      const value = readValue(field, cell, date1904)
      values[field] = value
      if (value) continue

      const { label } = MAILING_FIELDS[field]
      const text = cellText(cell)
      errors.push(
        text ? `${label} cannot be read: "${text}".` : `${label} is missing.`,
      )
    }
    rows.push({ rowNumber: row + 1, values, errors })
  }
  return rows
}
