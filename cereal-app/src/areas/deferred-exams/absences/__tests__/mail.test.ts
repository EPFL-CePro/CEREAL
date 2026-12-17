import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  type AbsenceTreatedEmail,
  sendAbsenceTreatedEmail,
} from "@/areas/deferred-exams/absences/mail"
import { sendTemplatedMail } from "@/lib/mail/send-template"

vi.mock("@/lib/mail/send-template", () => ({
  sendTemplatedMail: vi.fn(),
}))

const accepted = { examCode: "CS-101", examName: "Intro", isAccepted: true }
const refused = {
  examCode: "MATH-101",
  examName: "Analysis",
  isAccepted: false,
}

function email(
  isAbsenceAccepted: boolean,
  registrations: AbsenceTreatedEmail["registrations"],
): AbsenceTreatedEmail {
  return {
    studentEmail: "student@epfl.ch",
    dateFrom: new Date("2026-12-01T00:00:00Z"),
    dateTo: new Date("2026-12-03T00:00:00Z"),
    isAbsenceAccepted,
    registrations,
  }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(sendTemplatedMail).mockResolvedValue({
    status: "sent",
    mail: { to: "", cc: "", subject: "", body: "" },
    sentEmailId: 1,
  })
})

describe("sendAbsenceTreatedEmail", () => {
  it.each([
    ["absence_refused", email(false, [accepted])],
    ["absence_accepted_no_deferred_exam", email(true, [])],
    ["absence_accepted_deferred_exams_refused", email(true, [refused])],
    ["absence_accepted_deferred_exams", email(true, [accepted, refused])],
  ])("sends %s", async (templateKey, data) => {
    await sendAbsenceTreatedEmail(data)

    expect(vi.mocked(sendTemplatedMail).mock.calls[0][0]).toBe(templateKey)
  })

  it("lists only the accepted exams", async () => {
    await sendAbsenceTreatedEmail(email(true, [accepted, refused]))

    expect(vi.mocked(sendTemplatedMail).mock.calls[0][1]).toMatchObject({
      "student.email": "student@epfl.ch",
      accepted_exams: "- CS-101 - Intro",
    })
  })

  it("returns the result of the email", async () => {
    const result = { status: "disabled", sentEmailId: 1 } as const
    vi.mocked(sendTemplatedMail).mockResolvedValue(result)

    expect(await sendAbsenceTreatedEmail(email(false, []))).toEqual(result)
  })
})
