import "server-only"

import { logger } from "@/lib/logger"
import { prisma } from "@/lib/prisma"

import { type TemplateContext, renderString } from "./render"
import {
  getMailSubjectPrefix,
  type MailAttachment,
  type MailResult,
  sendMail,
} from "./send"
import { type SentEmailLinks } from "./sent-email"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  resolveTemplate,
  type TemplateContent,
  type TemplateDefinition,
} from "./templates"

import type { Prisma } from "@/generated/prisma/client"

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

// Fills the template customized by an admin if there is one, otherwise the default of the code.
// Throws if the template can't be read.
async function buildTemplatedMail(
  key: EmailTemplateKey,
  context: TemplateContext,
): Promise<TemplateContent> {
  // null if no admin has changed this template
  const customizedTemplate = await prisma.email_template.findUnique({
    where: { template_key: key },
  })
  const content = resolveTemplate(key, customizedTemplate)

  return {
    subject: renderString(content.subject, context),
    body: renderString(content.body, context),
    to: renderString(content.to, context),
    cc: renderString(content.cc, context),
    replyTo: renderString(content.replyTo, context),
  }
}

// The email as sendTemplatedMail would send it, without sending nor recording anything.
// Throws if the template can't be read.
export async function previewTemplatedMail(
  key: EmailTemplateKey,
  context: TemplateContext,
): Promise<TemplateContent> {
  const mail = await buildTemplatedMail(key, context)
  return { ...mail, subject: `${getMailSubjectPrefix()}${mail.subject}` }
}

// Sends the filled template. The SMTP account always comes from the code. Never throws, like sendMail.
export async function sendTemplatedMail(
  key: EmailTemplateKey,
  context: TemplateContext,
  attachments: MailAttachment[] = [],
  record: MailRecordOptions = {},
): Promise<MailResult> {
  const definition: TemplateDefinition = EMAIL_TEMPLATES[key]

  let mail: TemplateContent
  try {
    mail = await buildTemplatedMail(key, context)
  } catch (error) {
    log.error({ err: error, template: key }, "Email template not read")
    // Nothing was built, so there is nothing to record
    return { status: "failed", sentEmailId: null }
  }

  return sendMail({
    kind: key,
    to: mail.to,
    subject: mail.subject,
    body: mail.body,
    cc: mail.cc,
    replyTo: mail.replyTo || undefined,
    account: definition.account ?? "default",
    attachments,
    sentBy: record.sentBy ?? null,
    context: record.snapshot,
    links: record.links,
  })
}
