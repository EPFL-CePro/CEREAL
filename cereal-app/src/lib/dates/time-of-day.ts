/* Times of day written "HH:MM" (24 h), as stored in the database for the
deferred exams, handled as a number of minutes since midnight. */

const TIME_OF_DAY = /^([01]\d|2[0-3]):([0-5]\d)$/

// "08:15" => 495, null when the text is not a valid "HH:MM" time
export function parseTimeOfDay(value: string): number | null {
  const match = TIME_OF_DAY.exec(value)
  if (!match) return null
  return Number(match[1]) * 60 + Number(match[2])
}

// 495 => "08:15"
export function formatTimeOfDay(minutes: number): string {
  const pad = (value: number) => String(value).padStart(2, "0")
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`
}

/* Time typed by hand => "HH:MM": "8:15", "815" and "0815" give "08:15", "8"
gives "08:00". A text that is not a valid time is given back unchanged (the
form then shows that it is not valid). */
export function normalizeTimeOfDay(text: string): string {
  const trimmed = text.trim()
  const match =
    /^(\d{1,2}):(\d{2})$/.exec(trimmed) ??
    /^(\d{1,2})(\d{2})$/.exec(trimmed) ??
    /^(\d{1,2})()$/.exec(trimmed)
  if (!match) return text
  const time = `${match[1].padStart(2, "0")}:${match[2] || "00"}`
  return parseTimeOfDay(time) === null ? text : time
}
