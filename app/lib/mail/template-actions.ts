"use server"

import { requirePermission } from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { resolveTemplate } from "@/app/lib/mail/render"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateContent,
  type TemplateSection,
} from "@/app/lib/mail/templates"
import { prisma } from "@/app/lib/prisma"

// A template of the code in the admin settings
export type EmailTemplateSettings = {
  key: EmailTemplateKey
  section: TemplateSection
  name: string
  content: TemplateContent
  isCustomized: boolean // the admin's changes are saved in the DB
}

// Templates of the code, with the admin's changes
export async function getAllEmailTemplates(): Promise<EmailTemplateSettings[]> {
  await requirePermission(Permission.ADMIN)
  const customizedTemplates = await prisma.email_template.findMany()
  const customizedByKey = new Map(
    customizedTemplates.map((template) => [template.template_key, template]),
  )

  return (Object.keys(EMAIL_TEMPLATES) as EmailTemplateKey[]).map((key) => {
    const customizedTemplate = customizedByKey.get(key) ?? null
    return {
      key,
      section: EMAIL_TEMPLATES[key].section,
      name: EMAIL_TEMPLATES[key].name,
      content: resolveTemplate(key, customizedTemplate),
      isCustomized: customizedTemplate !== null,
    }
  })
}

// Saves the admin's changes (the row is created on the first change), with the section and name of the code
export async function updateEmailTemplate(
  templateKey: string,
  content: TemplateContent,
) {
  await requirePermission(Permission.ADMIN)
  if (!Object.hasOwn(EMAIL_TEMPLATES, templateKey)) {
    throw new Error("Unknown email template")
  }
  const definition = EMAIL_TEMPLATES[templateKey as EmailTemplateKey]
  const data = {
    section: definition.section,
    name: definition.name,
    subject: content.subject,
    body: content.body,
    recipients_to: content.to,
    recipients_cc: content.cc,
    reply_to: content.replyTo,
  }

  await prisma.email_template.upsert({
    where: { template_key: templateKey },
    update: data,
    create: { template_key: templateKey, ...data },
  })
}

// Removes the admin's changes: the default of the code is used again
export async function resetEmailTemplate(templateKey: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.email_template.deleteMany({
    where: { template_key: templateKey },
  })
}
