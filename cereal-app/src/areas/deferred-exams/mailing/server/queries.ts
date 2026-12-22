import "server-only"

import {
  type MailingSummary,
  type SentConvocation,
} from "@/areas/deferred-exams/mailing/types"
import { type Prisma } from "@/generated/prisma/client"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { fetchMultiplePersonsBySciper } from "@/lib/epfl/epfl-api"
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

function toSentConvocation(
  row: Prisma.sent_email_deferred_mailingGetPayload<{
    include: { sent_email: { select: { sent_at: true } } }
  }>,
): SentConvocation {
  return {
    email: row.student_email,
    examCode: row.exam_code,
    room: row.room,
    startTime: row.start_time,
    endTime: row.end_time,
    sentAt: row.sent_email.sent_at,
  }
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
  return rows.map(toSentConvocation)
}

// Names of the admins by sciper, empty if the EPFL API can't give them
async function getAdminNames(scipers: number[]): Promise<Map<number, string>> {
  const persons = await fetchMultiplePersonsBySciper(
    [...new Set(scipers)].join(","),
  ).catch(() => [])
  return new Map(
    persons.map(({ id, firstname, lastname }) => [
      Number(id),
      `${firstname} ${lastname}`,
    ]),
  )
}

// Mailings of the active deferred session, the last one first
export async function getActiveSessionMailings(): Promise<MailingSummary[]> {
  await requirePermission(Permission.ADMIN)
  const mailings = await prisma.deferred_mailing.findMany({
    where: { session: { is_active: true } },
    include: {
      emails: {
        include: { sent_email: { select: { sent_at: true } } },
        orderBy: { sent_email_id: "asc" },
      },
    },
    orderBy: { id: "desc" },
  })
  const names = await getAdminNames(
    mailings.map((mailing) => mailing.created_by),
  )
  return mailings.map((mailing) => ({
    id: mailing.id,
    examDate: formatDateOnlyValue(mailing.exam_date),
    fileName: mailing.file_name,
    rowCount: mailing.row_count,
    createdAt: mailing.created_at,
    createdBy: names.get(mailing.created_by) ?? String(mailing.created_by),
    convocations: mailing.emails.map((email) => ({
      id: email.sent_email_id,
      ...toSentConvocation(email),
    })),
  }))
}
