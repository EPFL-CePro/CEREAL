import { describe, expect, it } from "vitest"

import { EMAIL_TEMPLATES, type EmailTemplateKey } from "../templates"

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
