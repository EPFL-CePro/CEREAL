import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { getActiveDeferredSessionTracking } from "@/areas/deferred-exams/shared/database"
import { sendDeferredExamTeacherEmail } from "@/areas/deferred-exams/tracking/actions"
import {
  type DeferredSessionTracking,
  type TrackedExam,
} from "@/areas/deferred-exams/tracking/types"
import { requirePermission } from "@/lib/auth/require-permission"
import { fetchMultiplePersonsBySciper } from "@/lib/epfl/epfl-api"
import { sendTemplatedMail } from "@/lib/mail/send-template"

// Everything around the action is replaced: only its logic is tested
vi.mock("@/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/areas/deferred-exams/shared/database", () => ({
  getActiveDeferredSessionTracking: vi.fn(),
}))
vi.mock("@/lib/epfl/epfl-api", () => ({
  fetchMultiplePersonsBySciper: vi.fn(),
}))
vi.mock("@/lib/mail/send-template", async () => ({
  sendTemplatedMail: vi.fn(),
  // Real behaviour: the tests stub MAIL_ENABLED
  isMailEnabled: (
    await vi.importActual<{ isMailEnabled: () => boolean }>(
      "@/lib/mail/send-template",
    )
  ).isMailEnabled,
}))

const EXAM_DATE = new Date("2026-07-06T00:00:00.000Z")

// An exam ready to be sent, with one accepted student
function exam(overrides: Partial<TrackedExam> = {}): TrackedExam {
  return {
    id: 7,
    day_id: 1,
    session_id: 1,
    exam_code: "CS-101",
    exam_name: "Programming",
    teachers: [
      { firstname: "Ada", name: "Lovelace", sciper: "111111" },
      { firstname: "Alan", name: "Turing", sciper: "222222" },
    ],
    slot: "morning",
    registrations: [
      {
        id: 1,
        exam_code: "CS-101",
        exam_name: "Programming",
        exam_date: new Date("2026-06-20"),
        exam_start_time: "09:15",
        exam_end_time: "11:15",
        sac_status: "accepted",
        sciper: 333333,
        first_name: "Grace",
        last_name: "Hopper",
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
    counts: { accepted: 1, notTreated: 0 },
    isRegistrationOpen: false,
    registrationLastDay: "2026-06-23",
    teacherEmail: null,
    ...overrides,
  }
}

function tracking(trackedExam: TrackedExam): DeferredSessionTracking {
  return {
    id: 1,
    name: "Deferred exams - July 2026",
    days: [
      {
        id: 1,
        date: EXAM_DATE,
        slots: [],
        exams: [trackedExam],
        counts: trackedExam.counts,
      },
    ],
    unmatched: [],
  }
}

const sentEmail = {
  to: "ada@epfl.ch, alan@epfl.ch",
  cc: "cepro-exams@epfl.ch",
  subject: "[CePro] CS-101 - Deferred exam on 2026-07-06",
  body: "Hello",
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.mocked(requirePermission).mockResolvedValue({ sciper: "999999" } as never)
  vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(
    tracking(exam()),
  )
  vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
    { id: "111111", email: "ada@epfl.ch" },
    { id: "222222", email: "alan@epfl.ch" },
  ] as never)
  // Sent and recorded: sentEmailId null would mean the record failed
  vi.mocked(sendTemplatedMail).mockResolvedValue({
    status: "sent",
    mail: sentEmail,
    sentEmailId: 1,
  })
})

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("sendDeferredExamTeacherEmail", () => {
  it("sends the CSV file to the teachers and keeps a trace of it", async () => {
    const result = await sendDeferredExamTeacherEmail(7)

    expect(result).toEqual({ success: true })
    expect(fetchMultiplePersonsBySciper).toHaveBeenCalledWith("111111,222222")

    const [key, context, attachments, options] =
      vi.mocked(sendTemplatedMail).mock.calls[0]
    expect(key).toBe("deferred_exam_teacher_list")
    expect(context["teachers.email"]).toBe("ada@epfl.ch, alan@epfl.ch")
    expect(attachments).toHaveLength(1)
    expect(attachments?.[0].filename).toBe("CS-101_2026-07-06_students.csv")
    expect(attachments?.[0].content).toContain("333333,Grace,Hopper")
    expect(options).toEqual({
      sentBy: 999999,
      snapshot: { exam_code: "CS-101", exam_name: "Programming" },
      links: {
        deferred_session_exams: { create: { deferred_session_exam_id: 7 } },
      },
    })
  })

  it("sends no attachment when no student is accepted", async () => {
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(
      tracking(
        exam({ registrations: [], counts: { accepted: 0, notTreated: 0 } }),
      ),
    )

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result).toEqual({ success: true })
    expect(vi.mocked(sendTemplatedMail).mock.calls[0][2]).toEqual([])
  })

  it("sends nothing when the emails are disabled", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("MAIL_ENABLED", "false")

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result.success).toBe(false)
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("refuses an exam that is not in the active session", async () => {
    const result = await sendDeferredExamTeacherEmail(42)

    expect(result).toEqual({
      success: false,
      error: "This exam is not part of the active deferred session.",
    })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("refuses when there is no active session", async () => {
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(null)

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result.success).toBe(false)
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("refuses an email already sent", async () => {
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(
      tracking(
        exam({
          teacherEmail: {
            sentAt: new Date("2026-06-26T09:00:00Z"),
            recipients: ["ada@epfl.ch"],
          },
        }),
      ),
    )

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result).toEqual({
      success: false,
      error: "The email has already been sent",
    })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("refuses while registrations are not treated", async () => {
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(
      tracking(exam({ counts: { accepted: 1, notTreated: 1 } })),
    )

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result.success).toBe(false)
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("refuses when the email of a teacher is not found", async () => {
    vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
      { id: "111111", email: "ada@epfl.ch" },
    ] as never)

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result).toEqual({
      success: false,
      error: "No email found for: Alan Turing. Nothing has been sent.",
    })
    expect(sendTemplatedMail).not.toHaveBeenCalled()
  })

  it("returns an error when the email could not be sent", async () => {
    // A failed send is still recorded, but without the link to the exam
    vi.mocked(sendTemplatedMail).mockResolvedValue({
      status: "failed",
      sentEmailId: 2,
    })

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result).toEqual({
      success: false,
      error: "The email could not be sent. Please try again.",
    })
  })

  it("warns when the email is sent but its trace is not saved", async () => {
    vi.mocked(sendTemplatedMail).mockResolvedValue({
      status: "sent",
      mail: sentEmail,
      sentEmailId: null,
    })

    const result = await sendDeferredExamTeacherEmail(7)

    expect(result).toEqual({
      success: true,
      warning: expect.stringContaining("could not be saved"),
    })
  })
})
