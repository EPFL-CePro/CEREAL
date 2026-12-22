import { describe, expect, it } from "vitest"

import {
  type MailingRow,
  type MailingValues,
  type SentConvocation,
} from "@/areas/deferred-exams/mailing/types"
import { checkMailingRows } from "@/areas/deferred-exams/mailing/utils/check-rows"

const DAY = "2026-07-06"

const ADA: MailingValues = {
  email: "ada.lovelace@epfl.ch",
  firstName: "Ada",
  lastName: "Lovelace",
  examCode: "MATH-101(f)",
  examName: "Analysis I",
  room: "CE 1 3",
  examDate: DAY,
  startTime: "08:15",
  endTime: "10:15",
}

const row = (
  rowNumber: number,
  values: Partial<MailingValues> = {},
  errors: string[] = [],
): MailingRow => ({ rowNumber, values: { ...ADA, ...values }, errors })

const sentToAda = (
  sentAt: string,
  values: Partial<SentConvocation> = {},
): SentConvocation => ({
  email: ADA.email,
  examCode: ADA.examCode,
  room: ADA.room,
  startTime: ADA.startTime,
  endTime: ADA.endTime,
  ...values,
  sentAt: new Date(sentAt),
})

const check = (rows: MailingRow[], sent: SentConvocation[] = []) =>
  checkMailingRows(rows, DAY, sent)

describe("checkMailingRows", () => {
  it("accepts a correct row", () => {
    expect(check([row(2)])).toEqual([
      { ...row(2), warnings: [], status: "ready" },
    ])
  })

  it("blocks a row that could not be read", () => {
    const [checked] = check([row(2, { room: "" }, ["Room is missing."])])

    expect(checked).toMatchObject({
      status: "blocked",
      errors: ["Room is missing."],
    })
  })

  it.each([
    ["not an address", { email: "ada" }, '"ada" is not a valid email address.'],
    [
      "several addresses",
      { email: "ada@epfl.ch,alan@epfl.ch" },
      '"ada@epfl.ch,alan@epfl.ch" is not a valid email address.',
    ],
    [
      "another day",
      { examDate: "2026-07-07" },
      "The date is 07.07.2026, not 06.07.2026.",
    ],
    [
      "an end before the start",
      { endTime: "08:15" },
      "The exam must end after it starts.",
    ],
    ["a room too long", { room: "x".repeat(101) }, "The room is too long."],
  ])("blocks %s", (_name, values, error) => {
    expect(check([row(2, values)])[0]).toMatchObject({
      status: "blocked",
      errors: [error],
    })
  })

  it("only warns about an address outside EPFL", () => {
    const rows = check([
      row(2, { email: "ada@gmail.com" }),
      row(3, { email: "ada@notepfl.ch" }),
      row(4, { email: "ada@alumni.epfl.ch" }),
    ])

    expect(rows.map(({ status }) => status)).toEqual([
      "ready",
      "ready",
      "ready",
    ])
    expect(rows.map(({ warnings }) => warnings.length)).toEqual([1, 1, 0])
  })
})

describe("duplicates in the file", () => {
  it("keeps the first of the identical rows, whatever the case", () => {
    const rows = check([row(2), row(3, { email: "Ada.Lovelace@epfl.ch" })])

    expect(rows.map(({ status }) => status)).toEqual(["ready", "blocked"])
    expect(rows[1].errors).toEqual(["Same convocation as row 2."])
  })

  it("keeps none of the rows that contradict each other", () => {
    const rows = check([row(2), row(3, { room: "CE 1 4" })])

    expect(rows.map(({ errors }) => errors)).toEqual([
      ["Same student and exam as row 3, with another room or other times."],
      ["Same student and exam as row 2, with another room or other times."],
    ])
  })

  it("does not block a row because of a wrong one", () => {
    const rows = check([row(2, { room: "" }, ["Room is missing."]), row(3)])

    expect(rows.map(({ status }) => status)).toEqual(["blocked", "ready"])
  })

  it("accepts a student with two exams", () => {
    const rows = check([row(2), row(3, { examCode: "PHYS-101" })])

    expect(rows.map(({ status }) => status)).toEqual(["ready", "ready"])
  })
})

describe("convocations already sent", () => {
  it("recognises a convocation already sent", () => {
    const sent = sentToAda("2026-07-01T10:00:00Z")

    expect(check([row(2)], [sent])[0]).toMatchObject({
      status: "already_sent",
      sent,
    })
  })

  it.each([{ room: "CE 1 4" }, { startTime: "08:00" }, { endTime: "10:30" }])(
    "sees what has changed since: %o",
    (before) => {
      const sent = sentToAda("2026-07-01T10:00:00Z", before)

      expect(check([row(2)], [sent])[0]).toMatchObject({
        status: "changed",
        sent,
      })
    },
  )

  it("compares with the last convocation sent", () => {
    const rows = check(
      [row(2)],
      [
        sentToAda("2026-07-02T10:00:00Z"),
        sentToAda("2026-07-01T10:00:00Z", { room: "CE 1 4" }),
      ],
    )

    expect(rows[0].status).toBe("already_sent")
  })

  it("ignores the convocations of other students and exams", () => {
    const rows = check(
      [row(2)],
      [
        sentToAda("2026-07-01T10:00:00Z", { email: "alan@epfl.ch" }),
        sentToAda("2026-07-01T10:00:00Z", { examCode: "PHYS-101" }),
      ],
    )

    expect(rows[0].status).toBe("ready")
  })
})
