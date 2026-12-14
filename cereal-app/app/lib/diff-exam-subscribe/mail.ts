import "server-only"

import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import {
  type MailResult,
  sendTemplatedMail,
} from "@/app/lib/mail/send-template"

// DTO: everything the email needs, already resolved
export type AbsenceConfirmationEmail = {
  registrantEmail: string
  dateFrom: Date
  dateTo: Date
  exams: { examCode: string; examName: string }[]
  remark: string
}

export async function sendAbsenceConfirmationEmail(
  email: AbsenceConfirmationEmail,
): Promise<MailResult> {
  return sendTemplatedMail("absence_confirmation", {
    dateFrom: formatDateOnlyValue(email.dateFrom),
    dateTo: formatDateOnlyValue(email.dateTo),
    diff_exams:
      email.exams.length > 0
        ? email.exams
            .map((exam) => `${exam.examCode} - ${exam.examName}`)
            .join(", ")
        : "None",
    "registrant.email": email.registrantEmail,
    remark: email.remark,
  })
}
