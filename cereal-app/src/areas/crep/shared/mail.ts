import "server-only"

import { getExamContact } from "@/areas/crep/shared/server/exam-files"
import { type CrepExam, type CrepFileSpecs } from "@/areas/crep/shared/types"
import { type RegisteredStatus } from "@/areas/crep/shared/utils/exam-status"
import { describeFile } from "@/areas/crep/shared/utils/file-specs"
import { MIN_BUSINESS_DAYS_BEFORE_DELIVERY } from "@/lib/dates/business-days"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { type AuthorizedPersons } from "@/lib/epfl/types"
import { type MailResult, sendTemplatedMail } from "@/lib/mail/send-template"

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

// DTO: everything the email needs, already resolved
export type CrepSubscriptionEmail = {
  examCode: string
  examName: string
  examDate: string // YYYY-MM-DD
  desiredDate: string // YYYY-MM-DD
  contact: { firstname: string; lastname: string; email: string }
  authorizedPersonEmails: string[]
  files: (CrepFileSpecs & { file_name: string | null })[]
  remark: string | null
  status: RegisteredStatus
  registrantEmail: string
}

/*
    Message for the user and the CePro team when the exam printing situation needs attention, empty otherwise.
    `registered-warning`: a printing schedule could be found, but the timing is too short (less than `MIN_BUSINESS_DAYS_BEFORE_DELIVERY` business days between today and the desired delivery date)
    `registered-error`: a printing schedule could NOT be found, so the CePro (and Repro) team need to do something for the user.
    The text lines stay at column 0: in a template literal, the indentation would be part of the mail
*/
function getAttentionBlock(status: RegisteredStatus): string {
  if (status === "registered-error") {
    return `
⚠️ : Due to a printing planning extremely full or too tight delays, we could not determine a printing session for your exam.
The CePro team will get in touch with you as soon as possible to discuss about your situation.
`
  }
  if (status === "registered-warning") {
    return `
⚠️ : We would like to inform you that you choose a desired delivery date that is inferior to ${MIN_BUSINESS_DAYS_BEFORE_DELIVERY} business days from today.
The CePro team will get in touch with you shortly to discuss about your situation.
Next time, please register to the printing service earlier to make sur that the printing team has the right amount of time to print your exam correctly.
`
  }
  return ""
}

export async function sendCrepSubscriptionConfirmationEmail(
  email: CrepSubscriptionEmail,
): Promise<MailResult> {
  const attentionBlock = getAttentionBlock(email.status)

  return sendTemplatedMail("crep_printing_confirmation", {
    attentionPrefix: attentionBlock ? "REQUIRES ATTENTION - " : "",
    attentionBlock,
    course: `${email.examCode} - ${email.examName}`,
    examDate: formatDateOnlyValue(email.examDate),
    desiredDate: formatDateOnlyValue(email.desiredDate),
    contact: `${email.contact.firstname} ${email.contact.lastname} (${email.contact.email})`,
    authorizedPersonsLine:
      email.authorizedPersonEmails.length > 0
        ? `- Authorized persons: ${email.authorizedPersonEmails.join(", ")}`
        : "",
    files: email.files.map((file) => `\n    - ${describeFile(file)}`).join(""),
    remarkLine: email.remark ? `- Additional remarks: ${email.remark}` : "",
    "registrant.email": email.registrantEmail,
  })
}
