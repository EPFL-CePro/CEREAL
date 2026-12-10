import { type email_template } from "@/app/generated/prisma/client"
import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  type TemplateContent,
} from "@/app/lib/mail/templates"

// The template customized by an admin (saved in the DB), otherwise the default of the code
export function resolveTemplate(
  key: EmailTemplateKey,
  customizedTemplate: email_template | null,
): TemplateContent {
  const { defaults } = EMAIL_TEMPLATES[key]
  return {
    subject: customizedTemplate?.subject ?? defaults.subject,
    body: customizedTemplate?.body ?? defaults.body,
    to: customizedTemplate?.recipients_to ?? defaults.to,
    cc: customizedTemplate?.recipients_cc ?? defaults.cc,
    replyTo: customizedTemplate?.reply_to ?? defaults.replyTo,
  }
}

export type TemplateContext = Record<string, string | number | null | undefined>

// Replace every {{token}} occurrence with its value from the context.
// Unknown tokens (or null/undefined values) resolve to an empty string.
export function renderString(
  template: string,
  context: TemplateContext,
): string {
  return template.replace(/{{\s*([\w.]+)\s*}}/g, (_match, token: string) => {
    const value = context[token]
    return value === null || value === undefined ? "" : String(value)
  })
}
