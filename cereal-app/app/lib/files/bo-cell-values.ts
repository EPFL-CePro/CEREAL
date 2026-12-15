import * as XLSX from "xlsx"

import { formatTimeOfDay, parseTimeOfDay } from "@/app/lib/dates/time-of-day"

/* The BO file is an export we do not control: a date or time cell can hold a
real Excel date, a number without date format, a text ("15/12/2026",
"2026-12-15", "9h15") or a JS date. These functions read any of them into one
format. A value that cannot be read without guessing gives null: the texts are
always read day first (Swiss format), never month first. */

// Date system of the workbook: Excel for Mac files may count days from 1904
export type BODateSystem = { date1904: boolean }

// A date outside these years is taken as a misread value, not an exam date
const MIN_YEAR = 2000
const MAX_YEAR = 2100

type DateParts = { year: number; month: number; day: number }
type DateTimeParts = { date: DateParts; minutes: number | null }

// Empty cell, or a text of spaces only
export function isEmptyBOCell(cell: XLSX.CellObject | undefined): boolean {
  if (!cell || cell.t === "z") return true
  if (cell.v === undefined || cell.v === null) return true
  return typeof cell.v === "string" && cell.v.trim() === ""
}

// Value of a cell as shown to a person, for the warnings
export function describeBOCell(cell: XLSX.CellObject | undefined): string {
  if (!cell) return ""
  if (cell.w !== undefined) return cell.w
  if (cell.v instanceof Date) return cell.v.toISOString()
  return String(cell.v ?? "")
}

/* Date of a cell as an ISO string at UTC midnight ("2026-12-15T00:00:00.000Z"),
null when the cell is empty or cannot be read */
export function parseBODate(
  cell: XLSX.CellObject | undefined,
  dateSystem: BODateSystem,
): string | null {
  if (isEmptyBOCell(cell) || !cell) return null

  let date: DateParts | null = null
  if (cell.v instanceof Date) {
    date = datePartsOfJSDate(cell.v)
  } else if (typeof cell.v === "number") {
    date = datePartsOfNumber(cell.v, dateSystem)
  } else if (typeof cell.v === "string") {
    date = parseDateText(cell.v)?.date ?? null
  }

  return date ? toIsoDate(date) : null
}

// Time of a cell as "HH:MM", null when the cell is empty or cannot be read
export function parseBOTime(
  cell: XLSX.CellObject | undefined,
  dateSystem: BODateSystem,
): string | null {
  if (isEmptyBOCell(cell) || !cell) return null

  let minutes: number | null = null
  if (cell.v instanceof Date) {
    minutes = cell.v.getHours() * 60 + cell.v.getMinutes()
  } else if (typeof cell.v === "number") {
    minutes = minutesOfNumber(cell.v, dateSystem)
  } else if (typeof cell.v === "string") {
    // A time alone first: "10.11.12" is then 10:11:12, not the 10.11.2012
    minutes = parseTimeText(cell.v) ?? parseDateText(cell.v)?.minutes ?? null
  }

  return minutes === null ? null : formatTimeOfDay(minutes)
}

/* SheetJS gives the JS dates of a cell in local time (only when a file is read
with cellDates, or a sheet built from JS dates) */
function datePartsOfJSDate(value: Date): DateParts | null {
  if (Number.isNaN(value.getTime())) return null
  return {
    year: value.getFullYear(),
    month: value.getMonth() + 1,
    day: value.getDate(),
  }
}

/* A number is an Excel date (days since 1900 or 1904, with or without a date
format), or a date written 20261215 */
function datePartsOfNumber(
  value: number,
  dateSystem: BODateSystem,
): DateParts | null {
  if (!Number.isFinite(value)) return null

  if (Number.isInteger(value) && value >= 10000101 && value <= 99991231) {
    return parseDateText(String(value))?.date ?? null
  }

  const parsed = XLSX.SSF.parse_date_code(value, {
    date1904: dateSystem.date1904,
  })
  if (!parsed) return null
  return { year: parsed.y, month: parsed.m, day: parsed.d }
}

/* A number below 1 is a time (fraction of a day). Above, only a date with a
time is read (its fraction): a whole number has no time. */
function minutesOfNumber(
  value: number,
  dateSystem: BODateSystem,
): number | null {
  if (!Number.isFinite(value) || value < 0) return null
  if (value >= 1 && Number.isInteger(value)) return null

  if (value >= 1) {
    const parsed = XLSX.SSF.parse_date_code(value, {
      date1904: dateSystem.date1904,
    })
    if (!parsed || !isYearInRange(parsed.y)) return null
  }

  /* Rounded to the second first, as the fraction is not exact (09:15 can be
  stored 0.385416, that is 09:14:59.94), then the seconds are dropped as in
  the texts. parse_date_code would drop them without rounding. */
  const SECONDS_PER_DAY = 24 * 60 * 60
  const seconds =
    Math.round((value - Math.floor(value)) * SECONDS_PER_DAY) % SECONDS_PER_DAY
  return Math.floor(seconds / 60)
}

const DATE_DAY_FIRST = String.raw`(\d{1,2})\s*([./-])\s*(\d{1,2})\s*\2\s*(\d{4}|\d{2})`
// Year first is never followed by the day: "2026-12-15", "2026/12/15"
const DATE_YEAR_FIRST = String.raw`(\d{4})\s*([./-])\s*(\d{1,2})\s*\2\s*(\d{1,2})`
const DATE_COMPACT = String.raw`(\d{4})(\d{2})(\d{2})`
// "09:15", "9:15:00", "9.15", "9h15", "9h", "9 h 15"
const TIME = String.raw`(\d{1,2})(?:\s*[:.]\s*(\d{2})(?:[:.]\d{2}(?:[.,]\d+)?)?|\s*h\s*(\d{2})?)`
// UTC offset of an ISO text: "Z", "+01:00", "+0100"
const ZONE = String.raw`(Z|[+-]\d{2}:?\d{2})`

const DATE_TEXT_PATTERNS: {
  regex: RegExp
  toParts: (match: RegExpExecArray) => DateParts
}[] = [
  {
    regex: new RegExp(
      `^${DATE_DAY_FIRST}(?:(?:\\s+|T)${TIME}\\s*${ZONE}?)?$`,
      "i",
    ),
    toParts: (m) => ({
      day: Number(m[1]),
      month: Number(m[3]),
      year: toFullYear(m[4]),
    }),
  },
  {
    regex: new RegExp(
      `^${DATE_YEAR_FIRST}(?:(?:\\s+|T)${TIME}\\s*${ZONE}?)?$`,
      "i",
    ),
    toParts: (m) => ({
      year: Number(m[1]),
      month: Number(m[3]),
      day: Number(m[4]),
    }),
  },
  {
    regex: new RegExp(`^${DATE_COMPACT}$`),
    toParts: (m) => ({
      year: Number(m[1]),
      month: Number(m[2]),
      day: Number(m[3]),
    }),
  },
]

const TIME_ONLY = new RegExp(`^${TIME}$`, "i")

// Index of the first time group in each date pattern, after the date groups
const TIME_GROUP_INDEX = [5, 5, 4]

/* Date of a text, with its time when it has one. The date is checked (no
31.02), and so is the time (no 24:00). With a UTC offset, the date and time are
given in Zurich time. */
function parseDateText(text: string): DateTimeParts | null {
  const trimmed = text.trim()

  for (const [index, { regex, toParts }] of DATE_TEXT_PATTERNS.entries()) {
    const match = regex.exec(trimmed)
    if (!match) continue

    const date = toParts(match)
    if (!isValidDate(date)) return null

    const timeIndex = TIME_GROUP_INDEX[index]
    if (match[timeIndex] === undefined) return { date, minutes: null }

    const minutes = toMinutes(match, timeIndex)
    if (minutes === null) return null

    const zone = match[timeIndex + 3]
    return zone ? toZurich(date, minutes, zone) : { date, minutes }
  }

  return null
}

// Minutes since midnight of a text holding a time alone
function parseTimeText(text: string): number | null {
  const match = TIME_ONLY.exec(text.trim())
  return match ? toMinutes(match, 1) : null
}

// Minutes since midnight of the TIME groups starting at `index`
function toMinutes(match: RegExpExecArray, index: number): number | null {
  const hours = match[index]
  const minutes = match[index + 1] ?? match[index + 2] ?? "00"
  return parseTimeOfDay(`${hours.padStart(2, "0")}:${minutes}`)
}

// "26" => 2026: the BO file only holds dates of this century
function toFullYear(year: string): number {
  return year.length === 2 ? 2000 + Number(year) : Number(year)
}

function isYearInRange(year: number): boolean {
  return year >= MIN_YEAR && year <= MAX_YEAR
}

function isValidDate({ year, month, day }: DateParts): boolean {
  const date = new Date(Date.UTC(year, month - 1, day))
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  )
}

function toIsoDate(date: DateParts): string | null {
  if (!isYearInRange(date.year) || !isValidDate(date)) return null
  return new Date(Date.UTC(date.year, date.month - 1, date.day)).toISOString()
}

const ZURICH_FORMAT = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Europe/Zurich",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
})

/* An instant written with a UTC offset ("2026-12-14T23:00:00Z") is the
15.12.2026 at 00:00 in Zurich: the date and time are read in Zurich time */
function toZurich(
  date: DateParts,
  minutes: number,
  zone: string,
): DateTimeParts {
  const offsetMinutes =
    zone.toUpperCase() === "Z"
      ? 0
      : (zone.startsWith("-") ? -1 : 1) *
        (Number(zone.slice(1, 3)) * 60 + Number(zone.slice(-2)))
  const instant =
    Date.UTC(date.year, date.month - 1, date.day) +
    (minutes - offsetMinutes) * 60_000

  const parts = Object.fromEntries(
    ZURICH_FORMAT.formatToParts(instant).map(({ type, value }) => [
      type,
      Number(value),
    ]),
  )
  return {
    date: { year: parts.year, month: parts.month, day: parts.day },
    minutes: parts.hour * 60 + parts.minute,
  }
}
