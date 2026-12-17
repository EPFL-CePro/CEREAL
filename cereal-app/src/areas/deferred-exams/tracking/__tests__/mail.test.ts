import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  type TeacherListEmail,
  sendTeacherListEmail,
} from "@/areas/deferred-exams/tracking/mail"
import { STUDENTS_LIST_MESSAGES } from "@/areas/deferred-exams/tracking/utils/teacher-email-content"
import { sendTemplatedMail } from "@/lib/mail/send-template"

vi.mock("@/lib/mail/send-template", () => ({
  sendTemplatedMail: vi.fn(),
}))

const attachment = {
  filename: "CS-101_2026-07-06_students.csv",
  content: "SCIPER,FIRSTNAME,LASTNAME",
  contentType: "text/csv; charset=utf-8",
}

function email(overrides: Partial<TeacherListEmail> = {}): TeacherListEmail {
  return {
    examId: 7,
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
        accommodations: {
          status: "reviewed",
          source: "bo",
          extraTimePercent: null,
          breaksCapPercent: null,
          tablet: false,
          badges: [],
        },
      },
    ],
    attachment,
    sentBy: 999999,
    ...overrides,
  }
}

beforeEach(() => {
  vi.mocked(sendTemplatedMail)
    .mockReset()
    .mockResolvedValue({ status: "disabled", sentEmailId: 1 })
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
        studentsListFr: STUDENTS_LIST_MESSAGES.fr,
        studentsListEn: STUDENTS_LIST_MESSAGES.en,
        submissionDeadline: "29.06.2026",
      },
      [attachment],
      expect.anything(),
    )
  })

  it("records who sent it, a snapshot of the exam and the link to it", async () => {
    await sendTeacherListEmail(email())

    expect(vi.mocked(sendTemplatedMail).mock.calls[0][3]).toEqual({
      sentBy: 999999,
      snapshot: { exam_code: "CS-101", exam_name: "Programming" },
      links: {
        deferred_session_exams: { create: { deferred_session_exam_id: 7 } },
      },
    })
  })

  it("sends no attachment when there is none", async () => {
    await sendTeacherListEmail(email({ attachment: null }))

    expect(vi.mocked(sendTemplatedMail).mock.calls[0][2]).toEqual([])
  })

  it("returns the result of the send", async () => {
    vi.mocked(sendTemplatedMail).mockResolvedValue({
      status: "failed",
      sentEmailId: 2,
    })

    await expect(sendTeacherListEmail(email())).resolves.toEqual({
      status: "failed",
      sentEmailId: 2,
    })
  })
})
