"use server"
// TODO - Admin actions (editing the templates): move to areas/admin/settings/actions.ts once lib/mail exposes resolveTemplate

import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"

import { resolveTemplate } from "./render"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateContent,
  type TemplateSection,
} from "./templates"

// A template of the code in the admin settings
export type EmailTemplateSettings = {
  key: EmailTemplateKey
  section: TemplateSection
  name: string
  content: TemplateContent
  isCustomized: boolean // the content differs from the default of the code
}

function isSameAsDefault(key: EmailTemplateKey, content: TemplateContent) {
  const defaults = EMAIL_TEMPLATES[key].defaults
  return (Object.keys(defaults) as (keyof TemplateContent)[]).every(
    (field) => content[field] === defaults[field],
  )
}

// Templates of the code, with the admin's changes
export async function getAllEmailTemplates(): Promise<EmailTemplateSettings[]> {
  await requirePermission(Permission.ADMIN)
  const customizedTemplates = await prisma.email_template.findMany()
  const customizedByKey = new Map(
    customizedTemplates.map((template) => [template.template_key, template]),
  )

  return (Object.keys(EMAIL_TEMPLATES) as EmailTemplateKey[]).map((key) => {
    const content = resolveTemplate(key, customizedByKey.get(key) ?? null)
    return {
      key,
      section: EMAIL_TEMPLATES[key].section,
      name: EMAIL_TEMPLATES[key].name,
      content,
      isCustomized: !isSameAsDefault(key, content),
    }
  })
}

/* Saves the admin's changes, with the section and name of the code. Content
identical to the default deletes the row: the DB only keeps real changes. */
export async function updateEmailTemplate(
  templateKey: string,
  content: TemplateContent,
) {
  await requirePermission(Permission.ADMIN)
  if (!Object.hasOwn(EMAIL_TEMPLATES, templateKey)) {
    throw new Error("Unknown email template")
  }
  const key = templateKey as EmailTemplateKey
  if (isSameAsDefault(key, content)) {
    await resetEmailTemplate(key)
    return
  }

  const definition = EMAIL_TEMPLATES[key]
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
