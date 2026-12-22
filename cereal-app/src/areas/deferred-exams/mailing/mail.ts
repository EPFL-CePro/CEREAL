import "server-only"

import { type MailingValues } from "@/areas/deferred-exams/mailing/types"
import { getConvocationContext } from "@/areas/deferred-exams/mailing/utils/convocation-content"
import {
  type MailResult,
  previewTemplatedMail,
  sendTemplatedMail,
} from "@/lib/mail/send-template"

const TEMPLATE = "deferred_exam_convocation"

// The email the student would receive. Throws if the template can't be read.
export function previewConvocationEmail(values: MailingValues) {
  return previewTemplatedMail(TEMPLATE, getConvocationContext(values))
}

// Sends the convocation to the student. sendMail records it; the link to the
// mailing, telling that the student was convoked, is only saved if it was sent.
export function sendConvocationEmail(
  values: MailingValues,
  mailingId: number,
  sentBy: number, // sciper of the admin
): Promise<MailResult> {
  return sendTemplatedMail(TEMPLATE, getConvocationContext(values), [], {
    sentBy,
    snapshot: { exam_code: values.examCode, exam_name: values.examName },
    links: {
      deferred_mailing: {
        create: {
          mailing_id: mailingId,
          student_email: values.email,
          exam_code: values.examCode,
          start_time: values.startTime,
          end_time: values.endTime,
          room: values.room,
        },
      },
    },
  })
}
