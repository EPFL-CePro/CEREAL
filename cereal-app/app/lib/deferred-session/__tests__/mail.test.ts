import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  type TeacherListEmail,
  sendTeacherListEmail,
} from "@/app/lib/deferred-session/mail"
import { sendTemplatedMail } from "@/app/lib/mail/send-template"

vi.mock("@/app/lib/mail/send-template", () => ({
  sendTemplatedMail: vi.fn(),
}))

const attachment = {
  filename: "CS-101_2026-07-06_students.csv",
  content: "SCIPER,FIRSTNAME,LASTNAME",
  contentType: "text/csv; charset=utf-8",
}

function email(overrides: Partial<TeacherListEmail> = {}): TeacherListEmail {
  return {
    examCode: "CS-101",
    examName: "Programming",
    examDate: new Date("2026-07-06T00:00:00.000Z"),
    slot: "afternoon",
    teacherEmails: ["ada@epfl.ch", "alan@epfl.ch"],
    registrations: [
      {
        sciper: 111111,
        first_name: "Ada",
        last_name: "Lovelace",
        sac_status: "accepted",
      },
    ],
    attachment,
    ...overrides,
  }
}

beforeEach(() => {
  vi.mocked(sendTemplatedMail).mockReset()
})

describe("sendTeacherListEmail", () => {
  it("fills every placeholder of the template and attaches the CSV", async () => {
    await sendTeacherListEmail(email())

    expect(sendTemplatedMail).toHaveBeenCalledWith(
      "deferred_exam_teacher_list",
      {
        "teachers.email": "ada@epfl.ch, alan@epfl.ch",
        examCode: "CS-101",
        examName: "Programming",
        examDate: "2026-07-06",
        slot: "afternoon",
        students:
          "1 student is registered to this deferred exam: you will find the list in the attached CSV file.",
      },
      [attachment],
    )
  })

  it("sends no attachment when there is none", async () => {
    await sendTeacherListEmail(email({ attachment: null }))

    expect(vi.mocked(sendTemplatedMail).mock.calls[0][2]).toEqual([])
  })

  it("returns the result of the send", async () => {
    vi.mocked(sendTemplatedMail).mockResolvedValue({ status: "failed" })

    await expect(sendTeacherListEmail(email())).resolves.toEqual({
      status: "failed",
    })
  })
})
