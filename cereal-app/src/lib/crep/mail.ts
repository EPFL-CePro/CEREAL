import "server-only"

import { getExamContact } from "@/lib/crep/exam-files"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { type AuthorizedPersons } from "@/lib/epfl/types"
import { type MailResult, sendTemplatedMail } from "@/lib/mail/send-template"
import { type CrepExam } from "@/types/crep-exam"

// The exam must be saved first: the email uses its data
export async function sendExamReadyToPickUpEmail(
  exam: CrepExam,
): Promise<MailResult> {
  const contact = getExamContact(exam)
  const authorizedPersons = JSON.parse(exam.authorized_persons)
    .map((ap: AuthorizedPersons) => ap.email)
    .join(", ")

  return sendTemplatedMail("exam_ready_to_pickup", {
    examCode: exam.exam_code,
    description: exam.exam_name,
    boxes: exam.boxes,
    "contact.email": contact.email,
    authorizedPersons,
  })
}

export async function sendExamReadyToPrintEmail(
  exam: CrepExam,
): Promise<MailResult> {
  // TODO - Set base URL in the .env APP_URL
  const examURL = `https://cereal.epfl.ch/crep/?openExamId=${exam.id}&day=${formatDateOnlyValue(exam.print_date)}`

  return sendTemplatedMail("exam_ready_to_print", {
    examCode: exam.exam_code,
    description: exam.exam_name,
    examURL,
  })
}
