import "server-only"

import { logger } from "@/app/lib/logger"
import { prisma } from "@/app/lib/prisma"

import { type TemplateContext, renderString, resolveTemplate } from "./render"
import { type MailAttachment, type MailResult, sendMail } from "./send"
import { type SentEmailLinks } from "./sent-email"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateDefinition,
} from "./templates"

import type { Prisma } from "@/app/generated/prisma/client"

// Public API of the mail module for the features (send.ts, render.ts, accounts.ts and sent-email.ts are internal)
export { isMailEnabled, type MailAttachment, type MailResult } from "./send"
export { type TemplateContext } from "./render"
export type { SentEmailLinks } from "./sent-email"

// How the email is recorded in sent_email, on top of what was sent
export type MailRecordOptions = {
  sentBy?: number | null // admin's sciper, null = sent automatically
  snapshot?: Prisma.InputJsonValue // saved as sent_email.context, e.g. { exam_code, exam_name }
  links?: SentEmailLinks // feature join rows, only saved if the email was actually sent
}

const log = logger.child({ module: "mail" })

// Sends the template customized by an admin if there is one, otherwise the default of the code.
// The SMTP account always comes from the code. Never throws, like sendMail.
export async function sendTemplatedMail(
  key: EmailTemplateKey,
  context: TemplateContext,
  attachments: MailAttachment[] = [],
  record: MailRecordOptions = {},
): Promise<MailResult> {
  const definition: TemplateDefinition = EMAIL_TEMPLATES[key]

  let content
  try {
    // null if no admin has changed this template
    const customizedTemplate = await prisma.email_template.findUnique({
      where: { template_key: key },
    })
    content = resolveTemplate(key, customizedTemplate)
  } catch (error) {
    log.error({ err: error, template: key }, "Email template not read")
    // Nothing was built, so there is nothing to record
    return { status: "failed", sentEmailId: null }
  }

  const subject = renderString(content.subject, context)
  const body = renderString(content.body, context)
  const to = renderString(content.to, context)
  const cc = renderString(content.cc, context)
  const replyTo = renderString(content.replyTo, context)

  return sendMail({
    kind: key,
    to,
    subject,
    body,
    cc,
    replyTo: replyTo || undefined,
    account: definition.account ?? "default",
    attachments,
    sentBy: record.sentBy ?? null,
    context: record.snapshot,
    links: record.links,
  })
}
