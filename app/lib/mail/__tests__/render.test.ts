import { describe, expect, it } from "vitest"

import { type email_template } from "@/app/generated/prisma/client"

import { renderString, resolveTemplate } from "../render"
import { EMAIL_TEMPLATES } from "../templates"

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

describe("renderString", () => {
  it("replaces each token with its value", () => {
    expect(
      renderString("{{examCode}} on {{ date }} for {{registrant.email}}", {
        examCode: "CS-101",
        date: "2026-12-14",
        "registrant.email": "ada@epfl.ch",
      }),
    ).toBe("CS-101 on 2026-12-14 for ada@epfl.ch")
  })

  it("replaces every occurrence of a token", () => {
    expect(renderString("{{code}} / {{code}}", { code: "CS-101" })).toBe(
      "CS-101 / CS-101",
    )
  })

  it("writes numbers as text", () => {
    expect(renderString("{{boxes}} boxes", { boxes: 3 })).toBe("3 boxes")
  })

  it("replaces unknown, null and undefined values with an empty string", () => {
    expect(
      renderString("[{{unknown}}][{{empty}}][{{missing}}]", {
        empty: null,
        missing: undefined,
      }),
    ).toBe("[][][]")
  })

  it("leaves the text without tokens unchanged", () => {
    expect(renderString("Hello {name}", { name: "Ada" })).toBe("Hello {name}")
  })
})
