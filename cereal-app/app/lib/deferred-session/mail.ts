import "server-only"

import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import {
  type StudentRegistration,
  formatStudentsSummary,
} from "@/app/lib/deferred-session/teacher-email-content"
import {
  type MailAttachment,
  type MailResult,
  sendTemplatedMail,
} from "@/app/lib/mail/send-template"
import { type DeferredExamSlot } from "@/types/deferredSession"

// DTO: everything the email needs, already resolved
export type TeacherListEmail = {
  examCode: string
  examName: string
  examDate: Date
  slot: DeferredExamSlot
  teacherEmails: string[]
  registrations: StudentRegistration[]
  attachment: MailAttachment | null // null when no student is accepted
}

export async function sendTeacherListEmail(
  email: TeacherListEmail,
): Promise<MailResult> {
  return sendTemplatedMail(
    "deferred_exam_teacher_list",
    {
      "teachers.email": email.teacherEmails.join(", "),
      examCode: email.examCode,
      examName: email.examName,
      examDate: formatDateOnlyValue(email.examDate),
      slot: email.slot,
      students: formatStudentsSummary(email.registrations),
    },
    email.attachment ? [email.attachment] : [],
  )
}
