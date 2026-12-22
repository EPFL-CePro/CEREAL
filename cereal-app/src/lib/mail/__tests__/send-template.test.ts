import { beforeEach, describe, expect, it, vi } from "vitest"

import { logger } from "@/lib/logger"
import { prisma } from "@/lib/prisma"

import { renderString } from "../render"
import { sendMail } from "../send"
import { previewTemplatedMail, sendTemplatedMail } from "../send-template"
import { EMAIL_TEMPLATES } from "../templates"

vi.mock("@/lib/prisma", () => ({
  prisma: { email_template: { findUnique: vi.fn() } },
}))
vi.mock("../send", () => ({
  sendMail: vi.fn(),
  isMailEnabled: vi.fn(),
  getMailSubjectPrefix: () => "TEST - ",
}))

const context = {
  "registrant.email": "ada@epfl.ch",
  courseName: "Programming",
}

const LINKS = {
  deferred_session_exams: { create: { deferred_session_exam_id: 7 } },
}

beforeEach(() => {
  vi.mocked(prisma.email_template.findUnique)
    .mockReset()
    .mockResolvedValue(null)
  vi.mocked(sendMail)
    .mockReset()
    .mockResolvedValue({ status: "disabled", sentEmailId: 1 })
  vi.spyOn(logger, "error").mockImplementation(() => {})
})

describe("sendTemplatedMail", () => {
  it("renders the default of the code with the context", async () => {
    const defaults = EMAIL_TEMPLATES.archiving_confirmation.defaults

    await sendTemplatedMail("archiving_confirmation", context)

    expect(sendMail).toHaveBeenCalledWith({
      kind: "archiving_confirmation",
      to: "ada@epfl.ch",
      subject: renderString(defaults.subject, context),
      body: renderString(defaults.body, context),
      cc: renderString(defaults.cc, context),
      replyTo: undefined, // empty Reply-To: not set
      account: "default",
      attachments: [],
      sentBy: null, // no record options: sent automatically
      context: undefined,
      links: undefined,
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
        kind: "absence_confirmation",
        account: "deferred_exams",
        attachments: [attachment],
      }),
    )
  })

  it("passes the record options to sendMail", async () => {
    await sendTemplatedMail("archiving_confirmation", context, [], {
      sentBy: 999999,
      snapshot: { exam_code: "CS-101", exam_name: "Programming" },
      links: LINKS,
    })

    expect(sendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        sentBy: 999999,
        // the snapshot is saved as sent_email.context
        context: { exam_code: "CS-101", exam_name: "Programming" },
        links: LINKS,
      }),
    )
  })

  it("returns the result of the send", async () => {
    const sent = {
      status: "sent",
      mail: { to: "ada@epfl.ch", cc: "", subject: "s", body: "b" },
      sentEmailId: 1,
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

    // Nothing was built, so nothing is sent or recorded
    expect(await sendTemplatedMail("archiving_confirmation", context)).toEqual({
      status: "failed",
      sentEmailId: null,
    })
    expect(sendMail).not.toHaveBeenCalled()
    expect(logger.error).toHaveBeenCalled()
  })
})

describe("previewTemplatedMail", () => {
  it("gives the email that would be sent, without sending it", async () => {
    vi.mocked(prisma.email_template.findUnique).mockResolvedValue({
      id: 1,
      template_key: "archiving_confirmation",
      section: "CEREAL",
      name: "Archiving confirmation",
      subject: "Archive of {{courseName}}",
      body: "Hello {{registrant.email}}",
      recipients_to: null,
      recipients_cc: "",
      reply_to: "",
    })

    expect(
      await previewTemplatedMail("archiving_confirmation", context),
    ).toEqual({
      subject: "TEST - Archive of Programming",
      body: "Hello ada@epfl.ch",
      to: "ada@epfl.ch",
      cc: "",
      replyTo: "",
    })
    expect(sendMail).not.toHaveBeenCalled()
  })
})
