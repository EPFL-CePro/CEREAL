import "server-only"

import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { type MailResult } from "@/app/lib/mail/send-mail"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"

// DTO: everything the email needs, already resolved
export type ExamSubscriptionEmail = {
  courseCode: string
  academicYear: string
  teacherEmails: string[]
  contactEmail: string
  registrantEmail: string
  service: string
  serviceLevel: string
  exams: { examType: string; date: Date | null }[]
  remark: string | null
}

export async function sendExamsSubscriptionConfirmationEmail(
  email: ExamSubscriptionEmail,
): Promise<MailResult> {
  return sendTemplatedMail("exam_services_confirmation", {
    course: email.courseCode,
    academicYear: email.academicYear,
    teachers: email.teacherEmails.join(", "),
    contactEmail: email.contactEmail,
    examTypes: email.exams.map((exam) => exam.examType).join(", "),
    service: email.service,
    serviceLevel: email.serviceLevel,
    examDates: email.exams
      .map(
        (exam) =>
          `    - ${exam.examType} : ${exam.date ? formatDateOnlyValue(exam.date) : "Don't know yet"}`,
      )
      .join("\n"),
    remark: email.remark ?? "",
    "registrant.email": email.registrantEmail,
  })
}
