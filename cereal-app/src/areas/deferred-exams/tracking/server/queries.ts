import "server-only"

import { prisma } from "@/lib/prisma"
import { type TeacherEmailSent } from "@/areas/deferred-exams/tracking/types"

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

  return new Map(
    rows.map((row) => [
      row.deferred_session_exam_id,
      {
        sentAt: row.sent_email.sent_at,
        // Saved by sendMail (splitRecipients): always an array of emails
        recipients: row.sent_email.recipients_to as string[],
      },
    ]),
  )
}
