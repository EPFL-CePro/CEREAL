const MS_PER_MINUTE = 60_000

const pad = (value: number) => String(value).padStart(2, "0")

export const parseDateOnly = (value: string) => {
  const [year, month, day] = value.split("-").map(Number)
  return new Date(year, month - 1, day)
}

// Inverse of fromDatabaseDateTime: the local wall-clock time stored as UTC, like every DATETIME read by Prisma
export function toDatabaseDateTime(value: Date): Date {
  return new Date(
    Date.UTC(
      value.getFullYear(),
      value.getMonth(),
      value.getDate(),
      value.getHours(),
      value.getMinutes(),
      value.getSeconds(),
      value.getMilliseconds(),
    ),
  )
}

export function fromDatabaseDateTime(value: Date): Date {
  return new Date(
    value.getUTCFullYear(),
    value.getUTCMonth(),
    value.getUTCDate(),
    value.getUTCHours(),
    value.getUTCMinutes(),
    value.getUTCSeconds(),
    value.getUTCMilliseconds(),
  )
}

export function formatDateInputValue(value: Date): string {
  return [
    value.getFullYear(),
    pad(value.getMonth() + 1),
    pad(value.getDate()),
  ].join("-")
}

export function formatTimeInputValue(value: Date): string {
  return `${pad(value.getHours())}:${pad(value.getMinutes())}`
}

export function formatDateTimeInputValue(value: Date): string {
  return `${formatDateInputValue(value)}T${formatTimeInputValue(value)}:${pad(value.getSeconds())}`
}

export function formatDateTimeForDatabase(value: Date): string {
  return `${formatDateInputValue(value)} ${formatTimeInputValue(value)}:${pad(value.getSeconds())}`
}

export function formatDateOnlyValue(
  value: Date | string | null | undefined,
): string {
  if (!value) return ""

  if (value instanceof Date) {
    return formatDateInputValue(fromDatabaseDateTime(value))
  }

  const dateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/)
  if (dateMatch) {
    return `${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`
  }

  const parsed = new Date(value)
  if (Number.isNaN(parsed.getTime())) {
    return ""
  }

  return formatDateInputValue(parsed)
}

export function getDatePartFromDateTimeString(
  value: string | null | undefined,
): string {
  if (!value) return ""

  const match = value.match(/^(\d{4}-\d{2}-\d{2})/)
  return match ? match[1] : ""
}

export function getTimePartFromDateTimeString(
  value: string | null | undefined,
): string {
  if (!value) return ""

  const match = value.match(/[T ](\d{2}:\d{2})/)
  return match ? match[1] : ""
}

export function dayAtHour(day: Date, hour: number): Date {
  const date = new Date(day)
  date.setHours(hour, 0, 0, 0)
  return date
}

/** Same time of day, `days` later (or earlier if negative), in local time */
// Same day in local time, whatever the hour
export function isSameCalendarDay(date: Date, targetDate: Date): boolean {
  return (
    date.getFullYear() === targetDate.getFullYear() &&
    date.getMonth() === targetDate.getMonth() &&
    date.getDate() === targetDate.getDate()
  )
}

export function addDays(date: Date, days: number): Date {
  const result = new Date(date)
  result.setDate(result.getDate() + days)
  return result
}

export function addMinutes(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * MS_PER_MINUTE)
}
