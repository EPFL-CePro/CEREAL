import { describe, expect, it } from "vitest"

import { type email_template } from "@/generated/prisma/client"

import {
  EMAIL_TEMPLATES,
  type EmailTemplateKey,
  resolveTemplate,
} from "../templates"

const keys = Object.keys(EMAIL_TEMPLATES) as EmailTemplateKey[]

// Tokens written as {{token}} in the default content of a template
function usedTokens(key: EmailTemplateKey) {
  const text = Object.values(EMAIL_TEMPLATES[key].defaults).join("\n")
  return [...text.matchAll(/{{\s*([\w.]+)\s*}}/g)].map((match) => match[1])
}

describe("EMAIL_TEMPLATES", () => {
  it.each(keys)("%s only uses the placeholders it declares", (key) => {
    const declared = EMAIL_TEMPLATES[key].placeholders.map(
      (placeholder) => placeholder.token,
    )

    expect(
      usedTokens(key).filter((token) => !declared.includes(token)),
    ).toEqual([])
  })

  it.each(keys)("%s has a subject, a body and a recipient", (key) => {
    const { subject, body, to } = EMAIL_TEMPLATES[key].defaults

    expect(subject.trim()).not.toBe("")
    expect(body.trim()).not.toBe("")
    expect(to.trim()).not.toBe("")
  })
})

const defaults = EMAIL_TEMPLATES.archiving_confirmation.defaults

function customizedTemplate(
  fields: Partial<email_template> = {},
): email_template {
  return {
    id: 1,
    template_key: "archiving_confirmation",
    section: "CEREAL",
    name: "Archiving confirmation",
    subject: null,
    body: null,
    recipients_to: null,
    recipients_cc: null,
    reply_to: null,
    ...fields,
  }
}

describe("resolveTemplate", () => {
  it("uses the default of the code when no admin changed the template", () => {
    expect(resolveTemplate("archiving_confirmation", null)).toEqual(defaults)
  })

  it("uses the fields customized by an admin", () => {
    const content = resolveTemplate(
      "archiving_confirmation",
      customizedTemplate({
        subject: "New subject",
        body: "New body",
        recipients_to: "a@epfl.ch",
        recipients_cc: "b@epfl.ch",
        reply_to: "c@epfl.ch",
      }),
    )

    expect(content).toEqual({
      subject: "New subject",
      body: "New body",
      to: "a@epfl.ch",
      cc: "b@epfl.ch",
      replyTo: "c@epfl.ch",
    })
  })

  it("falls back to the default for each null field", () => {
    const content = resolveTemplate(
      "archiving_confirmation",
      customizedTemplate({ subject: "New subject" }),
    )

    expect(content).toEqual({ ...defaults, subject: "New subject" })
  })

  it("keeps an empty field: the admin emptied it on purpose", () => {
    const content = resolveTemplate(
      "archiving_confirmation",
      customizedTemplate({ recipients_cc: "" }),
    )

    expect(content.cc).toBe("")
  })
})
