import "server-only"

import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateContext,
  type TemplateDefinition,
  renderString,
  resolveTemplate,
} from "@/app/lib/mail/email-templates"
import { type MailAttachment, sendMail } from "@/app/lib/mail/send-mail"
import { prisma } from "@/app/lib/prisma"

// Sends the template customized by an admin if there is one, otherwise the default of the code.
// The SMTP account always comes from the code.
export async function sendTemplatedMail(
  key: EmailTemplateKey,
  context: TemplateContext,
  attachments: MailAttachment[] = [],
) {
  const definition: TemplateDefinition = EMAIL_TEMPLATES[key]
  // null if no admin has changed this template
  const customizedTemplate = await prisma.email_template.findUnique({
    where: { template_key: key },
  })
  const content = resolveTemplate(key, customizedTemplate)

  const subject = renderString(content.subject, context)
  const body = renderString(content.body, context)
  const to = renderString(content.to, context)
  const cc = renderString(content.cc, context)
  const replyTo = renderString(content.replyTo, context)

  const isSent = await sendMail({
    to,
    subject,
    content: body,
    cc,
    replyTo: replyTo || undefined,
    account: definition.account ?? "default",
    attachments,
  })

  // What was actually sent, so that the caller can keep a trace of it (null if emails are disabled)
  return isSent ? { to, cc, subject, body } : null
}
