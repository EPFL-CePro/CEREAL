"use server"

import { requirePermission } from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { prisma } from "@/app/lib/prisma"

export type ClearDeferredExamsDataResult =
  | {
      success: true
      deleted: {
        teacherEmails: number
        registrations: number
        absences: number
      }
    }
  | { success: false; error: string }

/* Empty the data of the deferred exams before a new session: the absences of
the students, their deferred exam registrations and the emails sent to the
teachers. The sessions (days, exams) and the certificates on the NAS are kept.
Everything is deleted in one transaction: all or nothing. The registrations
are deleted before the absences they refer to (foreign key). */
export async function clearDeferredExamsData(): Promise<ClearDeferredExamsDataResult> {
  const user = await requirePermission(Permission.ADMIN)

  try {
    const [teacherEmails, registrations, absences] = await prisma.$transaction([
      prisma.sent_email.deleteMany({
        where: { kind: "deferred_exam_teacher_list" },
      }),
      prisma.deferred_exam_registration.deleteMany(),
      prisma.exam_student_absence.deleteMany(),
    ])

    const deleted = {
      teacherEmails: teacherEmails.count,
      registrations: registrations.count,
      absences: absences.count,
    }
    console.warn(
      `[clearDeferredExamsData] Cleared by ${user.sciper}:`,
      JSON.stringify(deleted),
    )
    return { success: true, deleted }
  } catch (err) {
    console.error("[clearDeferredExamsData] Clearing failed", err)
    return {
      success: false,
      error:
        "The deferred exams data could not be cleared. Nothing was deleted.",
    }
  }
}
