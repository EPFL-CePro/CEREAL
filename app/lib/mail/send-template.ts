import "server-only"

import {
  type TemplateContext,
  renderString,
  resolveTemplate,
} from "@/app/lib/mail/render"
import {
  type MailAttachment,
  type MailResult,
  sendMail,
} from "@/app/lib/mail/send"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateDefinition,
} from "@/app/lib/mail/templates"
import { prisma } from "@/app/lib/prisma"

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
      `[sendTemplatedMail] Template "${key}" could not be read`,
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
