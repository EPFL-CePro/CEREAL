import "server-only"

import { prisma } from "@/app/lib/prisma"

import { type TemplateContext, renderString, resolveTemplate } from "./render"
import { type MailAttachment, type MailResult, sendMail } from "./send"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateDefinition,
} from "./templates"

// Public API of the mail module for the features (send.ts, render.ts and accounts.ts are internal)
export { isMailEnabled, type MailAttachment, type MailResult } from "./send"
export { type TemplateContext } from "./render"

// Sends the template customized by an admin if there is one, otherwise the default of the code.
// The SMTP account always comes from the code. Never throws, like sendMail.
export async function sendTemplatedMail(
  key: EmailTemplateKey,
  context: TemplateContext,
  attachments: MailAttachment[] = [],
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
    console.error(
      '[sendTemplatedMail] Template "%s" could not be read',
      key,
      error,
    )
    return { status: "failed" }
  }

  const subject = renderString(content.subject, context)
  const body = renderString(content.body, context)
  const to = renderString(content.to, context)
  const cc = renderString(content.cc, context)
  const replyTo = renderString(content.replyTo, context)

  return sendMail({
    to,
    subject,
    body,
    cc,
    replyTo: replyTo || undefined,
    account: definition.account ?? "default",
    attachments,
  })
}
