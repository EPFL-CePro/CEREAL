import "server-only"
import nodemailer from "nodemailer"

import { logger } from "@/app/lib/logger"

import { type MailAccount, getMailAccountConfig } from "./accounts"
import {
  type SentEmailLinks,
  saveSentEmail,
  splitRecipients,
} from "./sent-email"

import type { EmailTemplateKey } from "./templates"
import type { Prisma } from "@/app/generated/prisma/client"

export type MailAttachment = {
  filename: string
  content: string
  contentType: string
}

const log = logger.child({ module: "mail" })

// Emails are always sent outside development, and in development only if MAIL_ENABLED=true
export function isMailEnabled() {
  return (
    process.env.NODE_ENV !== "development" ||
    process.env.MAIL_ENABLED === "true"
  )
}

// What has been sent (subject without the "TEST - " prefix)
export type SentMail = { to: string; cc: string; subject: string; body: string }

// Result of every email sent by the app: sending never throws, a failure is already logged.
// sentEmailId is the sent_email row recording it (null if recording failed)
export type MailResult =
  | { status: "sent"; mail: SentMail; sentEmailId: number | null }
  | { status: "disabled"; sentEmailId: number | null }
  | { status: "failed"; sentEmailId: number | null }

function getMailSubjectPrefix() {
  return process.env.CEREAL_ENV === "test" ? "TEST - " : ""
}

export async function sendMail({
  kind,
  to,
  subject,
  body,
  cc,
  replyTo,
  account = "default",
  attachments = [],
  sentBy = null,
  context,
  links,
}: {
  kind: EmailTemplateKey
  to: string
  subject: string
  body: string
  cc: string
  replyTo?: string
  account?: MailAccount
  attachments?: MailAttachment[]
  sentBy?: number | null // admin's sciper, null = sent automatically
  context?: Prisma.InputJsonValue // snapshot saved with the email, e.g. { exam_code, exam_name }
  links?: SentEmailLinks // feature join rows, only saved if the email was actually sent
}): Promise<MailResult> {
  const fullSubject = `${getMailSubjectPrefix()}${subject}`

  let status: MailResult["status"] = "disabled"
  let error: string | null = null

  if (isMailEnabled()) {
    try {
      const config = getMailAccountConfig(account)

      const transporter = nodemailer.createTransport({
        host: config.host,
        port: 587,
        secure: false,
        auth: { user: config.user, pass: config.pass },
      })

      await transporter.sendMail({
        from: config.from,
        to,
        cc,
        bcc: config.from, // copy of every sent email in the sending mailbox
        replyTo,
        subject: fullSubject,
        text: body,
        attachments,
      })

      status = "sent"
    } catch (err) {
      log.error({ err: error, subject, to, account }, "Email not sent")
      status = "failed"
      error = err instanceof Error ? err.message : String(err)
    }
  }

  // Recording never makes sendMail throw: the email may already be gone
  let sentEmailId: number | null = null
  try {
    sentEmailId = await saveSentEmail({
      kind,
      status,
      sentBy,
      recipientsTo: splitRecipients(to),
      recipientsCc: splitRecipients(cc),
      subject: fullSubject,
      body,
      error,
      context,
      attachments,
      links: status === "sent" ? links : undefined,
    })
  } catch (err) {
    console.error('[sendMail] recording "%s" to %s failed', subject, to, err)
  }

  if (status === "sent")
    return { status, mail: { to, cc, subject, body }, sentEmailId }
  return { status, sentEmailId }
}
