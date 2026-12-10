import "server-only"

import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { type EmailTemplateKey } from "@/app/lib/mail/email-templates"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"

// DTO: everything the email needs, already resolved
export type AbsenceTreatedEmail = {
  studentEmail: string
  dateFrom: Date
  dateTo: Date
  isAbsenceAccepted: boolean
  registrations: { examCode: string; examName: string; isAccepted: boolean }[]
}

function getAbsenceTreatedTemplateKey(
  email: AbsenceTreatedEmail,
): EmailTemplateKey {
  if (!email.isAbsenceAccepted) return "absence_refused"
  if (email.registrations.length === 0) {
    return "absence_accepted_no_deferred_exam"
  }
  if (!email.registrations.some((registration) => registration.isAccepted)) {
    return "absence_accepted_deferred_exams_refused"
  }
  return "absence_accepted_deferred_exams"
}

// Sent to the student once the SAC has treated the absence. False if emails are disabled.
export async function sendAbsenceTreatedEmail(
  email: AbsenceTreatedEmail,
): Promise<boolean> {
  const sent = await sendTemplatedMail(getAbsenceTreatedTemplateKey(email), {
    "student.email": email.studentEmail,
    dateFrom: formatDateOnlyValue(email.dateFrom),
    dateTo: formatDateOnlyValue(email.dateTo),
    accepted_exams: email.registrations
      .filter((registration) => registration.isAccepted)
      .map((exam) => `- ${exam.examCode} - ${exam.examName}`)
      .join("\n"),
  })
  return sent !== null
}
