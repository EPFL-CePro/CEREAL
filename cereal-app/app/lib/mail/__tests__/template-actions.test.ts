import { beforeEach, describe, expect, it, vi } from "vitest"

import { type email_template } from "@/app/generated/prisma/client"
import { requirePermission } from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { prisma } from "@/app/lib/prisma"

import {
  getAllEmailTemplates,
  resetEmailTemplate,
  updateEmailTemplate,
} from "../template-actions"
import { EMAIL_TEMPLATES, type EmailTemplateKey } from "../templates"

vi.mock("@/app/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/app/lib/prisma", () => ({
  prisma: {
    email_template: {
      findMany: vi.fn(),
      upsert: vi.fn(),
      deleteMany: vi.fn(),
    },
  },
}))

const KEY = "archiving_confirmation"
const defaults = EMAIL_TEMPLATES[KEY].defaults

// A row of the DB with the given content
function row(fields: Partial<email_template> = {}): email_template {
  return {
    id: 1,
    template_key: KEY,
    section: EMAIL_TEMPLATES[KEY].section,
    name: EMAIL_TEMPLATES[KEY].name,
    subject: defaults.subject,
    body: defaults.body,
    recipients_to: defaults.to,
    recipients_cc: defaults.cc,
    reply_to: defaults.replyTo,
    ...fields,
  }
}

async function getTemplate(key: EmailTemplateKey) {
  const templates = await getAllEmailTemplates()
  return templates.find((template) => template.key === key)
}

beforeEach(() => {
  vi.mocked(requirePermission).mockReset()
  vi.mocked(prisma.email_template.findMany).mockReset().mockResolvedValue([])
  vi.mocked(prisma.email_template.upsert).mockReset()
  vi.mocked(prisma.email_template.deleteMany).mockReset()
})

describe("getAllEmailTemplates", () => {
  it("lists every template of the code, for the admins only", async () => {
    const templates = await getAllEmailTemplates()

    expect(requirePermission).toHaveBeenCalledWith(Permission.ADMIN)
    expect(templates.map((template) => template.key)).toEqual(
      Object.keys(EMAIL_TEMPLATES),
    )
  })

  it("shows the default when no admin changed the template", async () => {
    expect(await getTemplate(KEY)).toEqual({
      key: KEY,
      section: EMAIL_TEMPLATES[KEY].section,
      name: EMAIL_TEMPLATES[KEY].name,
      content: defaults,
      isCustomized: false,
    })
  })

  it("shows the content of the DB as customized when it differs", async () => {
    vi.mocked(prisma.email_template.findMany).mockResolvedValue([
      row({ subject: "New subject" }),
    ])

    const template = await getTemplate(KEY)

    expect(template?.content.subject).toBe("New subject")
    expect(template?.isCustomized).toBe(true)
  })

  it("is not customized when the row of the DB is identical to the default", async () => {
    vi.mocked(prisma.email_template.findMany).mockResolvedValue([row()])

    expect((await getTemplate(KEY))?.isCustomized).toBe(false)
  })
})

describe("updateEmailTemplate", () => {
  it("saves the content with the section and name of the code", async () => {
    await updateEmailTemplate(KEY, { ...defaults, subject: "New subject" })

    expect(requirePermission).toHaveBeenCalledWith(Permission.ADMIN)
    const data = {
      section: EMAIL_TEMPLATES[KEY].section,
      name: EMAIL_TEMPLATES[KEY].name,
      subject: "New subject",
      body: defaults.body,
      recipients_to: defaults.to,
      recipients_cc: defaults.cc,
      reply_to: defaults.replyTo,
    }
    expect(prisma.email_template.upsert).toHaveBeenCalledWith({
      where: { template_key: KEY },
      update: data,
      create: { template_key: KEY, ...data },
    })
  })

  it("deletes the row when the content is identical to the default", async () => {
    await updateEmailTemplate(KEY, defaults)

    expect(prisma.email_template.upsert).not.toHaveBeenCalled()
    expect(prisma.email_template.deleteMany).toHaveBeenCalledWith({
      where: { template_key: KEY },
    })
  })

  it("refuses a template that is not in the code", async () => {
    await expect(updateEmailTemplate("unknown", defaults)).rejects.toThrow(
      "Unknown email template",
    )
    expect(prisma.email_template.upsert).not.toHaveBeenCalled()
  })
})

describe("resetEmailTemplate", () => {
  it("deletes the admin's changes, for the admins only", async () => {
    await resetEmailTemplate(KEY)

    expect(requirePermission).toHaveBeenCalledWith(Permission.ADMIN)
    expect(prisma.email_template.deleteMany).toHaveBeenCalledWith({
      where: { template_key: KEY },
    })
  })
})
