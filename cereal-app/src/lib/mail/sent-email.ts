import "server-only"

import { prisma } from "@/lib/prisma"

import type { MailAttachment } from "./send"
import type { EmailTemplateKey } from "./templates"
import type { Prisma, sent_email_status } from "@/generated/prisma/client"

// Relations a feature can attach to a sent email (one join table per feature).
// Add the relation name here when a new sent_email_<feature> table is created.
export type SentEmailLinks = Pick<
  Prisma.sent_emailCreateInput,
  "deferred_session_exams" | "deferred_mailing"
>

export type SentEmailInput = {
  kind: EmailTemplateKey
  status: sent_email_status
  sentBy: number | null // admin's sciper, null = sent automatically
  recipientsTo: string[]
  recipientsCc: string[]
  subject: string // as actually sent, including the "TEST - " prefix
  body: string
  error: string | null
  context?: Prisma.InputJsonValue // snapshot at send time, e.g. { exam_code, exam_name }
  attachments: MailAttachment[]
  links?: SentEmailLinks
}

// Records an email (sent, failed or disabled) with its attachments and feature links,
// in a single transaction. Only called by sendMail. Returns the new sent_email id.
export async function saveSentEmail(email: SentEmailInput) {
  const { id } = await prisma.sent_email.create({
    data: {
      kind: email.kind,
      status: email.status,
      sent_by: email.sentBy,
      recipients_to: email.recipientsTo,
      recipients_cc: email.recipientsCc,
      subject: email.subject,
      body: email.body,
      error: email.error,
      context: email.context,
      attachments: email.attachments.length
        ? {
            create: email.attachments.map((attachment) => ({
              file_name: attachment.filename,
              content_type: attachment.contentType,
              content: attachment.content,
            })),
          }
        : undefined,
      ...email.links,
    },
    select: { id: true },
  })
  return id
}

// Splits "a@epfl.ch, b@epfl.ch; c@epfl.ch" into ["a@epfl.ch", "b@epfl.ch", "c@epfl.ch"]
export function splitRecipients(value: string | undefined) {
  return (value ?? "")
    .split(/[,;]/)
    .map((address) => address.trim())
    .filter(Boolean)
}
