"use server"

import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"

export type ClearDeferredExamsDataResult =
  | {
      success: true
      deleted: {
        registrations: number
        absences: number
      }
    }
  | { success: false; error: string }

/* Empty the data of the deferred exams before a new session: the absences of
the students and their deferred exam registrations. The sessions (days, exams),
the certificates on the NAS and the log of the sent emails (sent_email) are kept.
Only what tells that an email was already sent is deleted (links to the exams,
mailings to the students): the emails can be sent again if the same session is
reused.
Everything is deleted in one transaction: all or nothing. The registrations
are deleted before the absences they refer to (foreign key). */
export async function clearDeferredExamsData(): Promise<ClearDeferredExamsDataResult> {
  const user = await requirePermission(Permission.ADMIN)

  try {
    const [, , registrations, absences] = await prisma.$transaction([
      prisma.sent_email_deferred_session_exam.deleteMany(),
      prisma.deferred_mailing.deleteMany(),
      prisma.deferred_exam_registration.deleteMany(),
      prisma.exam_student_absence.deleteMany(),
    ])

    const deleted = {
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
