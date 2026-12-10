import "server-only"

import { getExamContact } from "@/app/lib/crep/exam-files"
import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"
import { type CrepExam } from "@/types/crepExam"
import { type AuthorizedPersons } from "@/types/user"

// The exam must be saved first: the email uses its data. False if the email is not sent.
export async function sendExamReadyToPickUpEmail(exam: CrepExam) {
  const contact = getExamContact(exam)
  const authorizedPersons = JSON.parse(exam.authorized_persons)
    .map((ap: AuthorizedPersons) => ap.email)
    .join(", ")

  const sent = await sendTemplatedMail("exam_ready_to_pickup", {
    examCode: exam.exam_code,
    description: exam.exam_name,
    boxes: exam.boxes,
    "contact.email": contact.email,
    authorizedPersons,
  })
  return sent !== null
}

// False if the email is not sent
export async function sendExamReadyToPrintEmail(exam: CrepExam) {
  // TODO - Set base URL in the .env APP_URL
  const examURL = `https://cereal.epfl.ch/crep/?openExamId=${exam.id}&day=${formatDateOnlyValue(exam.print_date)}`

  const sent = await sendTemplatedMail("exam_ready_to_print", {
    examCode: exam.exam_code,
    description: exam.exam_name,
    examURL,
  })
  return sent !== null
}
