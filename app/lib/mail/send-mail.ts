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

function getMailSubjectPrefix() {
  return process.env.CEREAL_ENV === "test" ? "TEST - " : ""
}

// False if the emails are disabled: nothing has been sent
export async function sendMail({
  to,
  subject,
  content,
  cc,
  replyTo,
  account = "default",
  attachments = [],
}: {
  to: string
  subject: string
  content: string
  cc: string
  replyTo?: string
  account?: MailAccount
  attachments?: MailAttachment[]
}) {
  if (!isMailEnabled()) return false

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
    text: content,
    cc,
    replyTo,
    attachments,
  })
  return true
}
