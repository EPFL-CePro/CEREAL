import {
  type CheckedMailingRow,
  type MailingRow,
  type MailingValues,
  type SentConvocation,
} from "@/areas/deferred-exams/mailing/types"
import { parseTimeOfDay } from "@/lib/dates/time-of-day"

// One address only: a comma or a semicolon would add other recipients
const EMAIL_REGEX = /^[^\s@,;:<>()"]+@[^\s@,;:<>()"]+\.[^\s@,;:<>()"]+$/

// Sizes of the columns of sent_email_deferred_mailing
const MAX_LENGTHS = { email: 255, examCode: 30, room: 100 } as const

type ConvocationKey = Pick<MailingValues, "email" | "examCode">

// A student is convoked once to an exam: the day is the same for the whole file
const getKey = ({ email, examCode }: ConvocationKey) =>
  `${email.toLowerCase()}|${examCode.toUpperCase()}`

const isSameConvocation = (
  a: Omit<SentConvocation, "sentAt">,
  b: Omit<SentConvocation, "sentAt">,
) => a.room === b.room && a.startTime === b.startTime && a.endTime === b.endTime

const isEpflEmail = (email: string) => /@(.+\.)?epfl\.ch$/i.test(email)

const formatDate = (date: string) => date.split("-").reverse().join(".")

// The missing values already have their error
function getValueErrors(values: MailingValues, examDate: string): string[] {
  const errors: string[] = []
  if (values.email && !EMAIL_REGEX.test(values.email)) {
    errors.push(`"${values.email}" is not a valid email address.`)
  }
  if (values.examDate && values.examDate !== examDate) {
    errors.push(
      `The date is ${formatDate(values.examDate)}, not ${formatDate(examDate)}.`,
    )
  }
  const start = parseTimeOfDay(values.startTime)
  const end = parseTimeOfDay(values.endTime)
  if (start !== null && end !== null && end <= start) {
    errors.push("The exam must end after it starts.")
  }
  if (values.email.length > MAX_LENGTHS.email) {
    errors.push("The email address is too long.")
  }
  if (values.examCode.length > MAX_LENGTHS.examCode) {
    errors.push("The exam code is too long.")
  }
  if (values.room.length > MAX_LENGTHS.room) {
    errors.push("The room is too long.")
  }
  return errors
}

/* Rows sending the same convocation twice. When they are identical the first
one is kept. When they are not, nobody can tell which one is right: none is
kept. */
function getDuplicateErrors(rows: MailingRow[]): Map<number, string> {
  const rowsByKey = new Map<string, MailingRow[]>()
  for (const row of rows) {
    const key = getKey(row.values)
    rowsByKey.set(key, [...(rowsByKey.get(key) ?? []), row])
  }

  const errors = new Map<number, string>()
  for (const group of rowsByKey.values()) {
    const [first, ...others] = group
    if (others.every((row) => isSameConvocation(row.values, first.values))) {
      for (const { rowNumber } of others) {
        errors.set(rowNumber, `Same convocation as row ${first.rowNumber}.`)
      }
      continue
    }
    for (const { rowNumber } of group) {
      const otherRows = group
        .map((row) => row.rowNumber)
        .filter((other) => other !== rowNumber)
      errors.set(
        rowNumber,
        `Same student and exam as row ${otherRows.join(", ")}, with another room or other times.`,
      )
    }
  }
  return errors
}

/* Tells for each row whether it can be sent. `examDate` is the day of the
mailing (YYYY-MM-DD), `sent` the convocations already sent for this day. Used by
the page, and again by the server before sending. */
export function checkMailingRows(
  rows: MailingRow[],
  examDate: string,
  sent: SentConvocation[],
): CheckedMailingRow[] {
  // The last one sent is what the student knows
  const lastSent = new Map<string, SentConvocation>()
  for (const convocation of sent) {
    const key = getKey(convocation)
    const known = lastSent.get(key)
    if (!known || known.sentAt < convocation.sentAt) {
      lastSent.set(key, convocation)
    }
  }

  const checked = rows.map((row) => ({
    ...row,
    errors: [...row.errors, ...getValueErrors(row.values, examDate)],
  }))
  // Among the correct rows only: a wrong row must not block the right one
  const duplicateErrors = getDuplicateErrors(
    checked.filter((row) => row.errors.length === 0),
  )

  return checked.map((row): CheckedMailingRow => {
    const duplicateError = duplicateErrors.get(row.rowNumber)
    const errors = duplicateError ? [duplicateError] : row.errors
    if (errors.length > 0) {
      return { ...row, errors, warnings: [], status: "blocked" }
    }

    const warnings = isEpflEmail(row.values.email)
      ? []
      : ["This is not an EPFL email address."]
    const previous = lastSent.get(getKey(row.values))
    if (!previous) return { ...row, warnings, status: "ready" }
    return {
      ...row,
      warnings,
      status: isSameConvocation(previous, row.values)
        ? "already_sent"
        : "changed",
      sent: previous,
    }
  })
}
