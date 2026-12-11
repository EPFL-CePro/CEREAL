import { beforeEach, describe, expect, it, vi } from "vitest"

import { prisma } from "@/app/lib/prisma"

import { renderString } from "../render"
import { sendMail } from "../send"
import { sendTemplatedMail } from "../send-template"
import { EMAIL_TEMPLATES } from "../templates"

vi.mock("@/app/lib/prisma", () => ({
  prisma: { email_template: { findUnique: vi.fn() } },
}))
vi.mock("../send", () => ({
  sendMail: vi.fn(),
  isMailEnabled: vi.fn(),
}))

const context = {
  "registrant.email": "ada@epfl.ch",
  courseName: "Programming",
}

beforeEach(() => {
  vi.mocked(prisma.email_template.findUnique)
    .mockReset()
    .mockResolvedValue(null)
  vi.mocked(sendMail).mockReset().mockResolvedValue({ status: "disabled" })
  vi.spyOn(console, "error").mockImplementation(() => {})
})

describe("sendTemplatedMail", () => {
  it("renders the default of the code with the context", async () => {
    const defaults = EMAIL_TEMPLATES.archiving_confirmation.defaults

    await sendTemplatedMail("archiving_confirmation", context)

    expect(sendMail).toHaveBeenCalledWith({
      to: "ada@epfl.ch",
      subject: renderString(defaults.subject, context),
      body: renderString(defaults.body, context),
      cc: renderString(defaults.cc, context),
      replyTo: undefined, // empty Reply-To: not set
      account: "default",
      attachments: [],
    })
  })

  it("renders the template customized by an admin", async () => {
    vi.mocked(prisma.email_template.findUnique).mockResolvedValue({
      id: 1,
      template_key: "archiving_confirmation",
      section: "CEREAL",
      name: "Archiving confirmation",
      subject: "Archive of {{courseName}}",
      body: null,
      recipients_to: null,
      recipients_cc: "",
      reply_to: "{{registrant.email}}",
    })

    await sendTemplatedMail("archiving_confirmation", context)

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        subject: "Archive of Programming",
        to: "ada@epfl.ch",
        cc: "",
        replyTo: "ada@epfl.ch",
      }),
    )
  })

  it("sends from the account of the template, with the attachments", async () => {
    const attachment = {
      filename: "a.csv",
      content: "a",
      contentType: "text/csv",
    }

    await sendTemplatedMail("absence_confirmation", context, [attachment])

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        account: "deferred_exams",
        attachments: [attachment],
      }),
    )
  })

  it("returns the result of the send", async () => {
    const sent = {
      status: "sent",
      mail: { to: "ada@epfl.ch", cc: "", subject: "s", body: "b" },
    } as const
    vi.mocked(sendMail).mockResolvedValue(sent)

    expect(await sendTemplatedMail("archiving_confirmation", context)).toEqual(
      sent,
    )
  })

  it("fails without throwing when the template can't be read", async () => {
    vi.mocked(prisma.email_template.findUnique).mockRejectedValue(
      new Error("DB down"),
    )

    expect(await sendTemplatedMail("archiving_confirmation", context)).toEqual({
      status: "failed",
    })
    expect(sendMail).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalled()
  })
})
