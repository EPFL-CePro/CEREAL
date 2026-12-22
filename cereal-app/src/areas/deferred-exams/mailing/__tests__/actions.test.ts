import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  getSentConvocationsOfDay,
  previewConvocation,
  sendConvocations,
  startMailing,
} from "@/areas/deferred-exams/mailing/actions"
import {
  type ConvocationToSend,
  MAILING_BATCH_SIZE,
} from "@/areas/deferred-exams/mailing/schemas"
import {
  getActiveMailing,
  getActiveSessionDay,
  getSentConvocations,
} from "@/areas/deferred-exams/mailing/server/queries"
import {
  type MailingValues,
  type SentConvocation,
} from "@/areas/deferred-exams/mailing/types"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { logger } from "@/lib/logger"
import {
  isMailEnabled,
  previewTemplatedMail,
  sendTemplatedMail,
} from "@/lib/mail/send-template"
import { prisma } from "@/lib/prisma"

// Everything around the actions is replaced: only their logic is tested
vi.mock("@/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { deferred_mailing: { create: vi.fn() } },
}))
vi.mock("@/lib/mail/send-template", () => ({
  isMailEnabled: vi.fn(),
  previewTemplatedMail: vi.fn(),
  sendTemplatedMail: vi.fn(),
}))
vi.mock("@/areas/deferred-exams/mailing/server/queries", () => ({
  getActiveMailing: vi.fn(),
  getActiveSessionDay: vi.fn(),
  getSentConvocations: vi.fn(),
}))

const DATE = new Date("2026-07-06T00:00:00.000Z")

const ADA: MailingValues = {
  email: "ada.lovelace@epfl.ch",
  firstName: "Ada",
  lastName: "Lovelace",
  examCode: "MATH-101(f)",
  examName: "Analysis I",
  room: "CE 1 3",
  examDate: "2026-07-06",
  startTime: "08:15",
  endTime: "10:15",
}

const toSend = (
  rowNumber: number,
  values: Partial<MailingValues> = {},
  resend = false,
): ConvocationToSend => ({ rowNumber, values: { ...ADA, ...values }, resend })

const sentToAda = (room = ADA.room): SentConvocation => ({
  email: ADA.email,
  examCode: ADA.examCode,
  room,
  startTime: ADA.startTime,
  endTime: ADA.endTime,
  sentAt: new Date("2026-07-01T10:00:00Z"),
})

const SENT = {
  status: "sent",
  mail: { to: ADA.email, cc: "", subject: "s", body: "b" },
  sentEmailId: 1,
} as const

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(logger, "error").mockImplementation(() => {})
  vi.mocked(requirePermission).mockResolvedValue({ sciper: "999999" } as never)
  vi.mocked(isMailEnabled).mockReturnValue(true)
  vi.mocked(getActiveSessionDay).mockResolvedValue({
    session_id: 1,
    date: DATE,
  })
  vi.mocked(getActiveMailing).mockResolvedValue({
    id: 5,
    session_id: 1,
    exam_date: DATE,
  })
  vi.mocked(getSentConvocations).mockResolvedValue([])
  vi.mocked(sendTemplatedMail).mockResolvedValue(SENT)
  vi.mocked(prisma.deferred_mailing.create).mockResolvedValue({
    id: 5,
  } as never)
})

describe("permissions", () => {
  it("refuses every action without the admin permission", async () => {
    vi.mocked(requirePermission).mockRejectedValue(new Error("Forbidden"))
    const mailing = { dayId: 1, fileName: "a.xlsx", rowCount: 1 }

    await expect(getSentConvocationsOfDay(1)).rejects.toThrow("Forbidden")
    await expect(previewConvocation(ADA)).rejects.toThrow("Forbidden")
    await expect(startMailing(mailing)).rejects.toThrow("Forbidden")
    await expect(sendConvocations(5, [toSend(2)])).rejects.toThrow("Forbidden")
    expect(requirePermission).toHaveBeenCalledWith(Permission.ADMIN)
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })
})

describe("getSentConvocationsOfDay", () => {
  it("gives what was sent for the day", async () => {
    vi.mocked(getSentConvocations).mockResolvedValue([sentToAda()])

    expect(await getSentConvocationsOfDay(1)).toEqual({
      success: true,
      sent: [sentToAda()],
    })
    expect(getSentConvocations).toHaveBeenCalledWith(1, DATE)
  })

  it("refuses a day that is not in the active session", async () => {
    vi.mocked(getActiveSessionDay).mockResolvedValue(null)

    expect(await getSentConvocationsOfDay(1)).toMatchObject({ success: false })
  })
})

describe("previewConvocation", () => {
  it("gives the email without sending it", async () => {
    const mail = { to: ADA.email, cc: "", replyTo: "", subject: "s", body: "b" }
    vi.mocked(previewTemplatedMail).mockResolvedValue(mail)

    expect(await previewConvocation(ADA)).toEqual({ success: true, mail })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("returns an error when the template cannot be read", async () => {
    vi.mocked(previewTemplatedMail).mockRejectedValue(new Error("DB down"))

    expect(await previewConvocation(ADA)).toMatchObject({ success: false })
  })
})

describe("startMailing", () => {
  const mailing = { dayId: 1, fileName: "deferred.xlsx", rowCount: 45 }

  it("creates the mailing of the day", async () => {
    expect(await startMailing(mailing)).toEqual({ success: true, mailingId: 5 })
    expect(prisma.deferred_mailing.create).toHaveBeenCalledWith({
      data: {
        session_id: 1,
        exam_date: DATE,
        file_name: "deferred.xlsx",
        row_count: 45,
        created_by: 999999,
      },
      select: { id: true },
    })
  })

  it("creates nothing when emails are disabled", async () => {
    vi.mocked(isMailEnabled).mockReturnValue(false)

    expect(await startMailing(mailing)).toMatchObject({ success: false })
    expect(prisma.deferred_mailing.create).not.toHaveBeenCalled()
  })

  it("refuses a day that is not in the active session", async () => {
    vi.mocked(getActiveSessionDay).mockResolvedValue(null)

    expect(await startMailing(mailing)).toMatchObject({ success: false })
    expect(prisma.deferred_mailing.create).not.toHaveBeenCalled()
  })
})

describe("sendConvocations", () => {
  it("sends the convocation and links it to the mailing", async () => {
    expect(await sendConvocations(5, [toSend(2)])).toEqual({
      success: true,
      results: [{ rowNumber: 2, status: "sent" }],
    })
    expect(sendTemplatedMail).toHaveBeenCalledWith(
      "deferred_exam_convocation",
      expect.objectContaining({ "student.email": ADA.email, room: "CE 1 3" }),
      [],
      {
        sentBy: 999999,
        snapshot: { exam_code: "MATH-101(f)", exam_name: "Analysis I" },
        links: {
          deferred_mailing: {
            create: {
              mailing_id: 5,
              student_email: ADA.email,
              exam_code: "MATH-101(f)",
              start_time: "08:15",
              end_time: "10:15",
              room: "CE 1 3",
            },
          },
        },
      },
    )
  })

  it("never sends the same convocation again, even when asked", async () => {
    vi.mocked(getSentConvocations).mockResolvedValue([sentToAda()])

    expect(await sendConvocations(5, [toSend(2, {}, true)])).toEqual({
      success: true,
      results: [{ rowNumber: 2, status: "skipped", message: "Already sent." }],
    })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("sends a changed convocation only when the admin asks for it", async () => {
    vi.mocked(getSentConvocations).mockResolvedValue([sentToAda("CE 1 4")])

    expect(await sendConvocations(5, [toSend(2)])).toMatchObject({
      results: [{ status: "skipped" }],
    })
    expect(sendTemplatedMail).not.toHaveBeenCalled()

    expect(await sendConvocations(5, [toSend(2, {}, true)])).toMatchObject({
      results: [{ status: "sent" }],
    })
  })

  it("skips a row of another day", async () => {
    expect(
      await sendConvocations(5, [toSend(2, { examDate: "2026-07-07" })]),
    ).toMatchObject({ results: [{ rowNumber: 2, status: "skipped" }] })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("goes on with the next rows after a failure", async () => {
    vi.mocked(sendTemplatedMail).mockResolvedValueOnce({
      status: "failed",
      sentEmailId: 1,
    })
    vi.mocked(getSentConvocations)
      .mockResolvedValueOnce([])
      .mockRejectedValueOnce(new Error("DB down"))
    const alan = { email: "alan@epfl.ch" }

    const result = await sendConvocations(5, [
      toSend(2),
      toSend(3),
      toSend(4, alan),
    ])

    expect(result).toMatchObject({
      results: [
        { rowNumber: 2, status: "failed" },
        { rowNumber: 3, status: "failed" },
        { rowNumber: 4, status: "sent" },
      ],
    })
  })

  it("warns when the email was sent but not recorded", async () => {
    vi.mocked(sendTemplatedMail).mockResolvedValue({
      ...SENT,
      sentEmailId: null,
    })

    expect(await sendConvocations(5, [toSend(2)])).toMatchObject({
      results: [
        {
          status: "sent",
          message: expect.stringContaining("Do not send it again"),
        },
      ],
    })
  })

  it.each([
    ["a missing value", [toSend(2, { room: "" })]],
    ["an invalid time", [toSend(2, { startTime: "TO REVIEW" })]],
    ["no row", []],
    [
      "too many rows",
      Array.from({ length: MAILING_BATCH_SIZE + 1 }, (_, i) => toSend(i + 2)),
    ],
  ])("refuses a batch with %s", async (_name, batch) => {
    expect(await sendConvocations(5, batch)).toMatchObject({ success: false })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("refuses a mailing that is not in the active session", async () => {
    vi.mocked(getActiveMailing).mockResolvedValue(null)

    expect(await sendConvocations(5, [toSend(2)])).toMatchObject({
      success: false,
    })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })
})
