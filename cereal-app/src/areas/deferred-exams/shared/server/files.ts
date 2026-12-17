import { randomUUID } from "crypto"
import {
  mkdir,
  writeFile,
  readdir,
  access,
  constants,
  rename,
  stat,
  readFile,
} from "fs/promises"
import path from "path"

import * as XLSX from "xlsx"

import {
  type BOFileReadIssue,
  type BoFileForUser,
  type XLSXFile,
} from "@/areas/deferred-exams/shared/types/bo-file"
import {
  type BODateSystem,
  describeBOCell,
  isEmptyBOCell,
  parseBODate,
  parseBOTime,
} from "@/areas/deferred-exams/shared/utils/bo-cell-values"
import { safeJoinPath } from "@/lib/files/safe-path"

const DEFFERED_EXAMS_DIR = process.env.DEFFERED_EXAMS_DIR

function getDeferredExamsDir(): string {
  if (!DEFFERED_EXAMS_DIR) {
    throw new Error("DEFFERED_EXAMS_DIR is not set in environment variables")
  }
  return DEFFERED_EXAMS_DIR
}

// Columns of the BO file read as a date and as times, whatever the cell holds
const BO_DATE_COLUMN = "date séance"
const BO_TIME_COLUMNS = ["heure séance", "heure fin séance"]

// Date system of a workbook: Excel for Mac files may count days from 1904
function getDateSystem(workbook: XLSX.WorkBook): BODateSystem {
  return { date1904: workbook.Workbook?.WBProps?.date1904 === true }
}

// date-formatted cells are converted to an ISO string.
function dateCellToIso(
  cell: XLSX.CellObject | undefined,
  dateSystem: BODateSystem,
): string | null {
  if (
    cell?.t !== "n" ||
    typeof cell.v !== "number" ||
    !XLSX.SSF.is_date(cell.z)
  )
    return null

  const parsedDate = XLSX.SSF.parse_date_code(cell.v, dateSystem)
  if (!parsedDate) return null

  return new Date(
    Date.UTC(parsedDate.y, parsedDate.m - 1, parsedDate.d),
  ).toISOString()
}

/* Headers of the first row. Spaces around them are removed, and accents are
written in one form (NFC): "é" can also be "e" followed by an accent, as in
some files saved on a Mac, and the column would then not be found. */
function getSheetHeaders(sheet: XLSX.WorkSheet, range: XLSX.Range): string[] {
  return Array.from({ length: range.e.c - range.s.c + 1 }, (_, index) => {
    const cell =
      sheet[XLSX.utils.encode_cell({ r: range.s.r, c: range.s.c + index })]
    const value = cell?.v
    return value === undefined || value === null
      ? ""
      : String(value).trim().normalize("NFC")
  })
}

export async function uploadXLSXFile(
  file: File,
  folderName: string,
): Promise<string> {
  const xlsxDirectory = safeJoinPath(getDeferredExamsDir(), folderName)

  //create folder
  await mkdir(xlsxDirectory, { recursive: true })

  const existingXLSXFile = await checkExistingXLSXFile(folderName)

  if (existingXLSXFile) {
    const existingXLSXPath = safeJoinPath(xlsxDirectory, existingXLSXFile)
    const backupXLSXFolderPath = safeJoinPath(xlsxDirectory, "old")

    await mkdir(backupXLSXFolderPath, { recursive: true })

    const backupExistingFilePath = safeJoinPath(
      backupXLSXFolderPath,
      existingXLSXFile,
    )
    await rename(existingXLSXPath, backupExistingFilePath)
  }

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  const filePath = safeJoinPath(xlsxDirectory, file.name)

  await writeFile(filePath, buffer)

  return filePath
}

export async function checkExistingXLSXFile(
  folderName: string,
): Promise<string> {
  const xlsxDirectory = safeJoinPath(getDeferredExamsDir(), folderName)

  try {
    await access(xlsxDirectory, constants.R_OK | constants.W_OK)
  } catch {
    return ""
  }

  const dir = await readdir(xlsxDirectory)
  const dirWithoutBackupFolder = dir.filter((name) => name !== "old")

  if (dirWithoutBackupFolder.length === 0) {
    return ""
  } else if (dirWithoutBackupFolder.length > 1) {
    throw new Error(
      `Multiple files found in folder ${xlsxDirectory.toString()}`,
    )
  }

  return dirWithoutBackupFolder[0]
}

export async function getExistingXLSXFile(
  folderName: string,
): Promise<XLSXFile | null> {
  const name = await checkExistingXLSXFile(folderName)
  if (!name) return null

  const filePath = safeJoinPath(getDeferredExamsDir(), folderName, name)
  const [fileStats, buffer] = await Promise.all([
    stat(filePath),
    readFile(filePath),
  ])
  const workbook = XLSX.read(buffer, { type: "buffer", cellNF: true })
  const dateSystem = getDateSystem(workbook)
  const firstSheetName = workbook.SheetNames[0] ?? ""
  const firstSheet = firstSheetName
    ? workbook.Sheets[firstSheetName]
    : undefined
  const rowCount = firstSheet?.["!ref"]
    ? XLSX.utils.decode_range(firstSheet["!ref"]).e.r + 1
    : 0

  const content = firstSheet
    ? (XLSX.utils.sheet_to_json(firstSheet, {
        defval: null,
        raw: true,
      }) as Record<string, unknown>[])
    : []

  if (firstSheet?.["!ref"]) {
    const range = XLSX.utils.decode_range(firstSheet["!ref"])
    const headers = getSheetHeaders(firstSheet, range)

    for (let row = range.s.r + 1; row <= range.e.r; row++) {
      const contentRow = content[row - range.s.r - 1]
      if (!contentRow) continue

      for (let col = range.s.c; col <= range.e.c; col++) {
        const header = headers[col - range.s.c]
        if (!header) continue

        const isoDate = dateCellToIso(
          firstSheet[XLSX.utils.encode_cell({ r: row, c: col })],
          dateSystem,
        )
        if (isoDate) contentRow[header] = isoDate
      }
    }
  }

  return {
    name,
    size: fileStats.size,
    lastModified: fileStats.mtime.toISOString(),
    firstSheetName,
    rowCount,
    content,
  }
}

export async function getExistingXLSXFileMetadata(
  folderName: string,
): Promise<Omit<XLSXFile, "content"> | null> {
  const name = await checkExistingXLSXFile(folderName)
  if (!name) return null

  const filePath = safeJoinPath(getDeferredExamsDir(), folderName, name)
  const [fileStats, buffer] = await Promise.all([
    stat(filePath),
    readFile(filePath),
  ])
  const workbook = XLSX.read(buffer, { type: "buffer", sheetRows: 1 })
  const firstSheetName = workbook.SheetNames[0] ?? ""
  const firstSheet = firstSheetName
    ? workbook.Sheets[firstSheetName]
    : undefined
  const sheetRange = firstSheet?.["!fullref"] ?? firstSheet?.["!ref"]
  const rowCount = sheetRange ? XLSX.utils.decode_range(sheetRange).e.r + 1 : 0

  return {
    name,
    size: fileStats.size,
    lastModified: fileStats.mtime.toISOString(),
    firstSheetName,
    rowCount,
  }
}

type BOFirstSheet = {
  sheet: XLSX.WorkSheet | undefined
  dateSystem: BODateSystem
}

// First sheet of the uploaded BO file (null if no BO file is uploaded)
async function readBOFirstSheet(): Promise<BOFirstSheet | null> {
  const name = await checkExistingXLSXFile("BO")
  if (!name) return null

  const filePath = safeJoinPath(getDeferredExamsDir(), "BO", name)
  const buffer = await readFile(filePath)
  const workbook = XLSX.read(buffer, { type: "buffer", cellNF: true })
  const firstSheetName = workbook.SheetNames[0] ?? ""
  return {
    sheet: firstSheetName ? workbook.Sheets[firstSheetName] : undefined,
    dateSystem: getDateSystem(workbook),
  }
}

/* Value of a cell of the BO file: the date and time columns are read whatever
the cell holds, the other date-formatted cells are converted to an ISO string */
function readBOCell(
  header: string,
  cell: XLSX.CellObject | undefined,
  dateSystem: BODateSystem,
): unknown {
  if (header === BO_DATE_COLUMN) return parseBODate(cell, dateSystem)
  if (BO_TIME_COLUMNS.includes(header)) return parseBOTime(cell, dateSystem)
  return dateCellToIso(cell, dateSystem) ?? cell?.v ?? null
}

// True when a date or time cell holds something that cannot be read
function isUnreadableBOCell(
  header: string,
  cell: XLSX.CellObject | undefined,
  dateSystem: BODateSystem,
): boolean {
  if (header !== BO_DATE_COLUMN && !BO_TIME_COLUMNS.includes(header)) {
    return false
  }
  return !isEmptyBOCell(cell) && readBOCell(header, cell, dateSystem) === null
}

export async function getBOFileRowsForSciper(
  sciper: string,
): Promise<BoFileForUser[] | null> {
  const bo = await readBOFirstSheet()
  if (bo === null) return null
  const { sheet: firstSheet, dateSystem } = bo
  if (!firstSheet?.["!ref"]) return []

  const range = XLSX.utils.decode_range(firstSheet["!ref"])
  const rawHeaders = getSheetHeaders(firstSheet, range)
  const headers = rawHeaders.map((header, index) => {
    const normalizedHeader = header || "__EMPTY"
    const previousHeaderCount = rawHeaders
      .slice(0, index)
      .filter(
        (previousHeader) => (previousHeader || "__EMPTY") === normalizedHeader,
      ).length

    return previousHeaderCount === 0
      ? normalizedHeader
      : `${normalizedHeader}_${previousHeaderCount}`
  })
  const sciperIndex = rawHeaders.indexOf("SCIPER")
  if (sciperIndex === -1) return []

  const rows: BoFileForUser[] = []
  const sciperColumn = range.s.c + sciperIndex

  for (let row = range.s.r + 1; row <= range.e.r; row++) {
    const sciperCell =
      firstSheet[XLSX.utils.encode_cell({ r: row, c: sciperColumn })]
    if (String(sciperCell?.v ?? "") !== sciper) continue

    const rowContent: Record<string, unknown> = {}

    for (let col = range.s.c; col <= range.e.c; col++) {
      const headerIndex = col - range.s.c
      if (!rawHeaders[headerIndex]) continue

      const header = headers[headerIndex]

      const cell = firstSheet[XLSX.utils.encode_cell({ r: row, c: col })]
      rowContent[header] = readBOCell(header, cell, dateSystem)

      // The row stays, without its date or time: the admins see the same warning
      if (isUnreadableBOCell(header, cell, dateSystem)) {
        console.warn(
          `[BO file] Unreadable "${header}" on row ${row + 1} for sciper ${sciper}: "${describeBOCell(cell)}"`,
        )
      }
    }

    rows.push(rowContent as BoFileForUser)
  }

  return rows
}
/* Texts of the column "Détails décision commission" of every student, by
sciper, read in one go for the lists of absences. null when no BO file is
uploaded. A student has one text per row (one row per exam). */
export async function getBOFileDecisionsBySciper(): Promise<Map<
  string,
  (string | null)[]
> | null> {
  const bo = await readBOFirstSheet()
  if (bo === null) return null
  const firstSheet = bo.sheet

  const decisions = new Map<string, (string | null)[]>()
  if (!firstSheet?.["!ref"]) return decisions

  const range = XLSX.utils.decode_range(firstSheet["!ref"])
  const headers = getSheetHeaders(firstSheet, range)
  const sciperIndex = headers.indexOf("SCIPER")
  const decisionIndex = headers.indexOf("Détails décision commission")
  if (sciperIndex === -1 || decisionIndex === -1) return decisions

  for (let row = range.s.r + 1; row <= range.e.r; row++) {
    const cell = (index: number) =>
      firstSheet[XLSX.utils.encode_cell({ r: row, c: range.s.c + index })]?.v
    const sciper = cell(sciperIndex)
    if (sciper === undefined || sciper === "") continue

    const decision = cell(decisionIndex)
    const key = String(sciper)
    const list = decisions.get(key) ?? []
    list.push(
      decision === undefined || decision === "" ? null : String(decision),
    )
    decisions.set(key, list)
  }

  return decisions
}

/* Problems of the BO file that hide exams from the students: a date or time
column missing, or a date or time cell that cannot be read. An empty cell is
not a problem: many rows hold a decision without exam. null when no BO file is
uploaded. */
export async function getBOFileReadIssues(): Promise<BOFileReadIssue[] | null> {
  const bo = await readBOFirstSheet()
  if (bo === null) return null
  const { sheet: firstSheet, dateSystem } = bo

  const checkedColumns = [BO_DATE_COLUMN, ...BO_TIME_COLUMNS]
  if (!firstSheet?.["!ref"]) {
    return checkedColumns.map((column) => ({ kind: "missingColumn", column }))
  }

  const range = XLSX.utils.decode_range(firstSheet["!ref"])
  const headers = getSheetHeaders(firstSheet, range)
  const issues: BOFileReadIssue[] = []

  for (const column of checkedColumns) {
    const index = headers.indexOf(column)
    if (index === -1) {
      issues.push({ kind: "missingColumn", column })
      continue
    }

    for (let row = range.s.r + 1; row <= range.e.r; row++) {
      const cell =
        firstSheet[XLSX.utils.encode_cell({ r: row, c: range.s.c + index })]
      if (isUnreadableBOCell(column, cell, dateSystem)) {
        issues.push({
          kind: "unreadableValue",
          column,
          row: row + 1,
          value: describeBOCell(cell),
        })
      }
    }
  }

  // In the order of the file: row by row, then column by column
  return issues.sort(
    (a, b) =>
      (a.kind === "unreadableValue" ? a.row : 0) -
        (b.kind === "unreadableValue" ? b.row : 0) ||
      checkedColumns.indexOf(a.column) - checkedColumns.indexOf(b.column),
  )
}

const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10MB
const getAbsencesDir = () => safeJoinPath(getDeferredExamsDir(), "certificates")
const ALLOWED_FILE_TYPES: Record<string, string> = {
  // Extension, MIME type
  ".pdf": "application/pdf",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
}

// Ordinary exam date (ISO string, UTC midnight) of each exam code of the BO file
export async function getBOFileOrdinaryExamDates(): Promise<
  Map<string, string>
> {
  const dates = new Map<string, string>()
  const bo = await readBOFirstSheet()
  const firstSheet = bo?.sheet
  if (!bo || !firstSheet?.["!ref"]) return dates

  const range = XLSX.utils.decode_range(firstSheet["!ref"])
  const headers = getSheetHeaders(firstSheet, range)
  const codeIndex = headers.indexOf(
    "codification matière (indépendant du plan)",
  )
  const dateIndex = headers.indexOf(BO_DATE_COLUMN)
  if (codeIndex === -1 || dateIndex === -1) return dates

  for (let row = range.s.r + 1; row <= range.e.r; row++) {
    const code =
      firstSheet[XLSX.utils.encode_cell({ r: row, c: range.s.c + codeIndex })]
        ?.v
    const date = parseBODate(
      firstSheet[XLSX.utils.encode_cell({ r: row, c: range.s.c + dateIndex })],
      bo.dateSystem,
    )
    if (!code || !date) continue

    // An exam has a single ordinary date: keep the latest one, just in case
    const key = String(code)
    const known = dates.get(key)
    if (!known || date > known) dates.set(key, date)
  }

  return dates
}

export async function uploadAbsenceFile(file: File): Promise<string> {
  if (file.size === 0) throw new Error("The file is empty")
  if (file.size > MAX_FILE_SIZE)
    throw new Error("The file is too large (max 10MB)")

  // Check file type
  const extension = path.extname(file.name).toLowerCase()
  if (ALLOWED_FILE_TYPES[extension] !== file.type) {
    throw new Error(
      `Invalid file type. Allowed types: ${Object.keys(ALLOWED_FILE_TYPES).join(", ")}`,
    )
  }

  // Create folder if it doesn't exist
  await mkdir(getAbsencesDir(), { recursive: true })

  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // Unique name
  const fileName = `${randomUUID()}${extension}`
  const filePath = safeJoinPath(getAbsencesDir(), fileName)
  await writeFile(filePath, buffer, { flag: "wx" }) // wx, fails if the file already exists

  return fileName
}
