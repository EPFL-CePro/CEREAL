import "server-only"

import { prisma } from "@/app/lib/prisma"
import { type TeacherEmailSent } from "@/types/deferredSessionTracking"

// The email sent to the teachers of each of these scheduled exams, by exam id
export async function getTeacherEmailsByExam(
  examIds: number[],
): Promise<Map<number, TeacherEmailSent>> {
  const rows = await prisma.sent_email_deferred_session_exam.findMany({
    where: {
      deferred_session_exam_id: { in: examIds },
      sent_email: { status: "sent" },
    },
    select: {
      deferred_session_exam_id: true,
      sent_email: { select: { sent_at: true, recipients_to: true } },
    },
  })

  const emails = new Map<number, TeacherEmailSent>()
  for (const row of rows) {
    if (row.deferred_session_exam_id === null) continue
    emails.set(row.deferred_session_exam_id, {
      sentAt: row.sent_email.sent_at,
      // Saved by saveTeacherEmail: always an array of emails
      recipients: row.sent_email.recipients_to as string[],
    })
  }
  return emails
}
