import { beforeEach, describe, expect, it, vi } from "vitest"

import { submitAbsence } from "@/areas/deferred-exams/registration/actions"
import { sendAbsenceConfirmationEmail } from "@/areas/deferred-exams/registration/mail"
import { hasTabletRightAtRegistration } from "@/areas/deferred-exams/shared/server/student-accommodations"
import { requireUser } from "@/lib/auth/require-permission"
import { isDeferredExamRegistrationOpen } from "@/lib/dates/business-days"
import { prisma } from "@/lib/prisma"

// Everything around the action is replaced: only its logic is tested
vi.mock("@/lib/auth/require-permission", () => ({
  requireUser: vi.fn(),
}))
vi.mock("@/lib/dates/business-days", () => ({
  isDeferredExamRegistrationOpen: vi.fn(),
}))
vi.mock("@/areas/deferred-exams/shared/server/student-accommodations", () => ({
  hasTabletRightAtRegistration: vi.fn(),
}))
vi.mock("@/areas/deferred-exams/registration/mail", () => ({
  sendAbsenceConfirmationEmail: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { $transaction: vi.fn() },
}))

const absenceCreate = vi.fn()
const registrationCreateMany = vi.fn()

const EXAM = {
  examCode: "CS-101",
  examName: "Programming",
  examDate: new Date("2026-06-03"),
  startTime: "08:15",
  endTime: "11:15",
  tabletRequested: null,
}

const SUBMISSION = {
  dateFrom: new Date("2026-06-01"),
  dateTo: new Date("2026-06-05"),
  certificateFileName: "certificate.pdf",
  comment: "",
  exams: [EXAM],
}

function savedTabletAnswers() {
  return registrationCreateMany.mock.calls[0][0].data.map(
    (registration: { tablet_requested: boolean | null }) =>
      registration.tablet_requested,
  )
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(requireUser).mockResolvedValue({
    sciper: "123456",
    first_name: "Ada",
    last_name: "Lovelace",
    email: "ada@epfl.ch",
  } as Awaited<ReturnType<typeof requireUser>>)
  vi.mocked(isDeferredExamRegistrationOpen).mockReturnValue(true)
  vi.mocked(hasTabletRightAtRegistration).mockResolvedValue(false)
  vi.mocked(sendAbsenceConfirmationEmail).mockResolvedValue({
    status: "sent",
  } as Awaited<ReturnType<typeof sendAbsenceConfirmationEmail>>)
  absenceCreate.mockResolvedValue({ id: 10 })
  vi.mocked(prisma.$transaction).mockImplementation((async (
    callback: (tx: unknown) => Promise<unknown>,
  ) =>
    callback({
      exam_student_absence: { create: absenceCreate },
      deferred_exam_registration: { createMany: registrationCreateMany },
    })) as never)
})

describe("submitAbsence tablet answers", () => {
  it.each([true, false])(
    "saves the answer %j of a student with the tablet right",
    async (answer) => {
      vi.mocked(hasTabletRightAtRegistration).mockResolvedValue(true)

      const result = await submitAbsence({
        ...SUBMISSION,
        exams: [{ ...EXAM, tabletRequested: answer }],
      })

      expect(result).toEqual({ success: true })
      expect(hasTabletRightAtRegistration).toHaveBeenCalledWith(123456)
      expect(savedTabletAnswers()).toEqual([answer])
    },
  )

  it("refuses a missing answer of a student with the tablet right", async () => {
    vi.mocked(hasTabletRightAtRegistration).mockResolvedValue(true)

    const result = await submitAbsence({
      ...SUBMISSION,
      exams: [{ ...EXAM, tabletRequested: true }, EXAM],
    })

    expect(result).toMatchObject({ success: false })
    expect(prisma.$transaction).not.toHaveBeenCalled()
  })

  it("ignores an answer sent without the tablet right", async () => {
    const result = await submitAbsence({
      ...SUBMISSION,
      exams: [{ ...EXAM, tabletRequested: true }],
    })

    expect(result).toEqual({ success: true })
    expect(savedTabletAnswers()).toEqual([null])
  })
})
