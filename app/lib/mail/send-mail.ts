import "server-only"
import nodemailer from "nodemailer"

import {
  type MailAccount,
  getMailAccountConfig,
} from "@/app/lib/mail/mail-accounts"

export type MailAttachment = {
  filename: string
  content: string
  contentType: string
}

// Emails are always sent outside development, and in development only if MAIL_ENABLED=true
export function isMailEnabled() {
  return (
    process.env.NODE_ENV !== "development" ||
    process.env.MAIL_ENABLED === "true"
  )
}

// What has been sent (subject without the "TEST - " prefix)
export type SentMail = { to: string; cc: string; subject: string; body: string }

// Result of every email sent by the app: sending never throws, a failure is already logged
export type MailResult =
  | { status: "sent"; mail: SentMail }
  | { status: "disabled" }
  | { status: "failed" }

function getMailSubjectPrefix() {
  return process.env.CEREAL_ENV === "test" ? "TEST - " : ""
}

export async function sendMail({
  to,
  subject,
  body,
  cc,
  replyTo,
  account = "default",
  attachments = [],
}: {
  to: string
  subject: string
  body: string
  cc: string
  replyTo?: string
  account?: MailAccount
  attachments?: MailAttachment[]
}): Promise<MailResult> {
  if (!isMailEnabled()) return { status: "disabled" }

  try {
    const config = getMailAccountConfig(account)

    const transporter = nodemailer.createTransport({
      host: config.host,
      port: 587,
      secure: false,
      auth: {
        user: config.user,
        pass: config.pass,
      },
    })

    await transporter.sendMail({
      from: config.from,
      to,
      subject: `${getMailSubjectPrefix()}${subject}`,
      text: body,
      cc,
      replyTo,
      attachments,
    })
    return { status: "sent", mail: { to, cc, subject, body } }
  } catch (error) {
    console.error(`[sendMail] "${subject}" to ${to} failed`, error)
    return { status: "failed" }
  }
}
