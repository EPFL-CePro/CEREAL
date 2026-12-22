// Data of a convocation read from the columns of the uploaded file
export type MailingField =
  | "email"
  | "firstName"
  | "lastName"
  | "examCode"
  | "examName"
  | "room"
  | "examDate"
  | "startTime"
  | "endTime"

// Column of the uploaded file, as listed in the dropdowns
export type MailingColumn = {
  index: number // Position in the sheet, 0 for the column A
  header: string // "" when the column has no title
  label: string // Unique: the letter is added to the headers used twice
  sample: string // First value of the column, "" when it is empty
}

// Column chosen for each data, null while the admin has not chosen one
export type MailingMapping = Record<MailingField, number | null>

/* Values of a row. The date is "YYYY-MM-DD" and the times "HH:MM". A value that
is missing or cannot be read is "", with an error on the row. */
export type MailingValues = Record<MailingField, string>

export type MailingRow = {
  rowNumber: number // Row in the file, as shown by Excel
  values: MailingValues
  errors: string[] // Why the row cannot be sent
}

// What a student was already told for an exam of this day
export type SentConvocation = Pick<
  MailingValues,
  "email" | "examCode" | "room" | "startTime" | "endTime"
> & { sentAt: Date }

export type CheckedMailingRow = MailingRow & {
  warnings: string[] // Shown to the admin, the row can still be sent
} & (
    | { status: "ready" | "blocked" }
    // "changed": sent with another room or other times
    | { status: "already_sent" | "changed"; sent: SentConvocation }
  )

// What happened to a row given to sendConvocations
export type ConvocationResult = {
  rowNumber: number
  status: "sent" | "failed" | "skipped"
  message?: string // Why it was not sent, or a warning when it was
}

// A mailing already done, with the convocations that were really sent
export type MailingSummary = {
  id: number
  examDate: string // YYYY-MM-DD
  fileName: string
  rowCount: number // Convocations to send: some may have failed
  createdAt: Date
  createdBy: string // Name of the admin, their sciper when it is unknown
  convocations: (SentConvocation & { id: number })[]
}
