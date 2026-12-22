import { beforeEach, describe, expect, it, vi } from "vitest"

import { clearDeferredExamsData } from "@/areas/deferred-exams/sessions/actions"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"

// Everything around the action is replaced: only its logic is tested
vi.mock("@/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    $transaction: vi.fn(),
    sent_email: { deleteMany: vi.fn() },
    sent_email_deferred_session_exam: { deleteMany: vi.fn() },
    deferred_mailing: { deleteMany: vi.fn() },
    deferred_exam_registration: { deleteMany: vi.fn() },
    exam_student_absence: { deleteMany: vi.fn() },
  },
}))

const transaction = vi.mocked(prisma.$transaction)

beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(console, "warn").mockImplementation(() => {})
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.mocked(requirePermission).mockResolvedValue({
    sciper: "123456",
  } as Awaited<ReturnType<typeof requirePermission>>)
  // Each deleteMany returns a marker: the order given to the transaction can be checked
  vi.mocked(prisma.sent_email_deferred_session_exam.deleteMany).mockReturnValue(
    "email links" as never,
  )
  vi.mocked(prisma.deferred_mailing.deleteMany).mockReturnValue(
    "mailings" as never,
  )
  vi.mocked(prisma.deferred_exam_registration.deleteMany).mockReturnValue(
    "registrations" as never,
  )
  vi.mocked(prisma.exam_student_absence.deleteMany).mockReturnValue(
    "absences" as never,
  )
})

describe("clearDeferredExamsData", () => {
  it("deletes the four tables in one transaction, registrations before absences", async () => {
    transaction.mockResolvedValue([
      { count: 2 },
      { count: 1 },
      { count: 5 },
      { count: 3 },
    ] as never)

    const result = await clearDeferredExamsData()

    expect(requirePermission).toHaveBeenCalledWith(Permission.ADMIN)
    expect(transaction).toHaveBeenCalledTimes(1)
    expect(transaction).toHaveBeenCalledWith([
      "email links",
      "mailings",
      "registrations",
      "absences",
    ])
    // Only the links and the mailings: sent_email is a log, never cleared
    expect(
      prisma.sent_email_deferred_session_exam.deleteMany,
    ).toHaveBeenCalledWith()
    expect(prisma.deferred_mailing.deleteMany).toHaveBeenCalledWith()
    expect(prisma.sent_email.deleteMany).not.toHaveBeenCalled()
    expect(prisma.deferred_exam_registration.deleteMany).toHaveBeenCalledWith()
    expect(prisma.exam_student_absence.deleteMany).toHaveBeenCalledWith()
    expect(result).toEqual({
      success: true,
      deleted: { registrations: 5, absences: 3 },
    })
  })

  it("returns an error when the transaction fails", async () => {
    transaction.mockRejectedValue(new Error("FK constraint"))

    const result = await clearDeferredExamsData()

    expect(result).toEqual({
      success: false,
      error: expect.stringContaining("Nothing was deleted"),
    })
  })

  it("deletes nothing without the admin permission", async () => {
    vi.mocked(requirePermission).mockRejectedValue(new Error("Forbidden"))

    await expect(clearDeferredExamsData()).rejects.toThrow("Forbidden")
    expect(transaction).not.toHaveBeenCalled()
    expect(prisma.exam_student_absence.deleteMany).not.toHaveBeenCalled()
  })
})
