import "server-only"

import { type SentConvocation } from "@/areas/deferred-exams/mailing/types"
import { prisma } from "@/lib/prisma"

// A day of the active deferred session, null when it is not one
export function getActiveSessionDay(dayId: number) {
  return prisma.deferred_session_day.findFirst({
    where: { id: dayId, session: { is_active: true } },
    select: { session_id: true, date: true },
  })
}

// A mailing of the active deferred session, null when it is not one
export function getActiveMailing(mailingId: number) {
  return prisma.deferred_mailing.findFirst({
    where: { id: mailingId, session: { is_active: true } },
    select: { id: true, session_id: true, exam_date: true },
  })
}

// Convocations already sent for a day of the session, to every student or to one
export async function getSentConvocations(
  sessionId: number,
  examDate: Date,
  studentEmail?: string,
): Promise<SentConvocation[]> {
  const rows = await prisma.sent_email_deferred_mailing.findMany({
    where: {
      student_email: studentEmail,
      mailing: { session_id: sessionId, exam_date: examDate },
    },
    include: { sent_email: { select: { sent_at: true } } },
    // Several emails can have the same second: the last one comes first
    orderBy: { sent_email_id: "desc" },
  })
  return rows.map((row) => ({
    email: row.student_email,
    examCode: row.exam_code,
    room: row.room,
    startTime: row.start_time,
    endTime: row.end_time,
    sentAt: row.sent_email.sent_at,
  }))
}
