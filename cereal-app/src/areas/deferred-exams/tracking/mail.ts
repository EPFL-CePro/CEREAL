import "server-only"

import { type DeferredExamSlot } from "@/areas/deferred-exams/shared/types/deferred-session"
import {
  type StudentRegistration,
  formatDottedDate,
  formatStudentsSummary,
  getSubmissionDeadline,
} from "@/areas/deferred-exams/tracking/utils/teacher-email-content"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import {
  type MailAttachment,
  type MailResult,
  sendTemplatedMail,
} from "@/lib/mail/send-template"

// DTO: everything the email needs, already resolved
export type TeacherListEmail = {
  examId: number // deferred_session_exam.id, linked to the recorded email
  examCode: string
  examName: string
  examDate: Date
  slot: DeferredExamSlot
  teacherEmails: string[]
  registrations: StudentRegistration[]
  attachment: MailAttachment | null // null when no student is accepted
  sentBy: number // sciper of the admin who sends it
}

// Sends the list of accepted students to the teachers of a scheduled exam.
// sendMail records it; the link to the exam is only saved if it was sent.
export async function sendTeacherListEmail(
  email: TeacherListEmail,
): Promise<MailResult> {
  const summary = formatStudentsSummary(email.registrations)
  return sendTemplatedMail(
    "deferred_exam_teacher_list",
    {
      "teachers.email": email.teacherEmails.join(", "),
      examCode: email.examCode,
      examName: email.examName,
      examDate: formatDateOnlyValue(email.examDate),
      slot: email.slot,
      studentsListFr: summary.fr,
      studentsListEn: summary.en,
      submissionDeadline: formatDottedDate(
        getSubmissionDeadline(email.examDate),
      ),
    },
    email.attachment ? [email.attachment] : [],
    {
      sentBy: email.sentBy,
      snapshot: { exam_code: email.examCode, exam_name: email.examName },
      links: {
        deferred_session_exams: {
          create: { deferred_session_exam_id: email.examId },
        },
      },
    },
  )
}
