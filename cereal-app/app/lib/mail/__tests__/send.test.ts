import nodemailer from "nodemailer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isMailEnabled, sendMail } from "../send"
import { saveSentEmail, splitRecipients } from "../sent-email"

import type * as SentEmailModule from "../sent-email"

vi.mock("nodemailer", () => ({
  default: { createTransport: vi.fn() },
}))
// sent-email.ts imports the Prisma client: it must never reach the database here
vi.mock("@/app/lib/prisma", () => ({ prisma: {} }))
// Only the recording is replaced, splitRecipients keeps its real behaviour
vi.mock("../sent-email", async (importOriginal) => ({
  ...(await importOriginal<typeof SentEmailModule>()),
  saveSentEmail: vi.fn(),
}))

const transporterSendMail = vi.fn()

const KIND = "exam_services_confirmation" as const

// What sendMail returns as sent (subject without the "TEST - " prefix)
const MAIL = {
  to: "ada@epfl.ch",
  subject: "Subject",
  body: "Body",
  cc: "cc@epfl.ch",
}

const LINKS = {
  deferred_session_exams: { create: { deferred_session_exam_id: 7 } },
}

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production")
  vi.stubEnv("CEREAL_ENV", "prod")
  vi.stubEnv("MAIL_SMTP_HOST", "smtp.example.com")
  vi.stubEnv("MAIL_AUTH_USER", "default-user")
  vi.stubEnv("MAIL_AUTH_PASS", "default-pass")
  vi.stubEnv("MAIL_FROM_EMAIL", "noreply@example.com")
  vi.stubEnv("MAIL_DEFERRED_AUTH_USER", "deferred-user")
  vi.stubEnv("MAIL_DEFERRED_AUTH_PASS", "deferred-pass")
  vi.stubEnv("MAIL_DEFERRED_FROM_EMAIL", "deferred@example.com")

  transporterSendMail.mockReset().mockResolvedValue({})
  vi.mocked(nodemailer.createTransport).mockReset()
  vi.mocked(nodemailer.createTransport).mockReturnValue({
    sendMail: transporterSendMail,
  } as unknown as ReturnType<typeof nodemailer.createTransport>)
  vi.mocked(saveSentEmail).mockReset().mockResolvedValue(1)
  vi.spyOn(console, "error").mockImplementation(() => {})
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.restoreAllMocks()
})

describe("isMailEnabled", () => {
  it.each([
    ["production", undefined, true],
    ["test", "false", true],
    ["development", undefined, false],
    ["development", "false", false],
    ["development", "true", true],
  ])("NODE_ENV=%s, MAIL_ENABLED=%s -> %s", (nodeEnv, mailEnabled, expected) => {
    vi.stubEnv("NODE_ENV", nodeEnv)
    vi.stubEnv("MAIL_ENABLED", mailEnabled)

    expect(isMailEnabled()).toBe(expected)
  })
})

describe("sendMail", () => {
  it("sends with the default account and returns what was sent", async () => {
    const result = await sendMail({
      ...MAIL,
      kind: KIND,
      replyTo: "reply@epfl.ch",
    })

    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: "smtp.example.com",
      port: 587,
      secure: false,
      auth: { user: "default-user", pass: "default-pass" },
    })
    expect(transporterSendMail).toHaveBeenCalledWith({
      from: "noreply@example.com",
      to: "ada@epfl.ch",
      cc: "cc@epfl.ch",
      bcc: "noreply@example.com",
      replyTo: "reply@epfl.ch",
      subject: "Subject",
      text: "Body",
      attachments: [],
    })
    expect(result).toEqual({ status: "sent", mail: MAIL, sentEmailId: 1 })
  })

  it("sends with the account it is given, with a copy to that account", async () => {
    await sendMail({ ...MAIL, kind: KIND, account: "deferred_exams" })

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        auth: { user: "deferred-user", pass: "deferred-pass" },
      }),
    )
    expect(transporterSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "deferred@example.com",
        bcc: "deferred@example.com",
      }),
    )
  })

  it("prefixes the subject in the test environment, but not in the returned mail", async () => {
    vi.stubEnv("CEREAL_ENV", "test")

    const result = await sendMail({ ...MAIL, kind: KIND })

    expect(transporterSendMail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: "TEST - Subject" }),
    )
    expect(result).toEqual({ status: "sent", mail: MAIL, sentEmailId: 1 })
  })

  it("sends nothing when the emails are disabled", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("MAIL_ENABLED", "false")

    expect(await sendMail({ ...MAIL, kind: KIND })).toEqual({
      status: "disabled",
      sentEmailId: 1,
    })
    expect(nodemailer.createTransport).not.toHaveBeenCalled()
  })

  it("fails without throwing when the account is not configured", async () => {
    vi.stubEnv("MAIL_DEFERRED_AUTH_PASS", "")

    const result = await sendMail({
      ...MAIL,
      kind: KIND,
      account: "deferred_exams",
    })

    expect(result).toEqual({ status: "failed", sentEmailId: 1 })
    expect(transporterSendMail).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalled()
  })

  it("fails without throwing when the SMTP server refuses the email", async () => {
    transporterSendMail.mockRejectedValue(new Error("EHOSTUNREACH"))

    expect(await sendMail({ ...MAIL, kind: KIND })).toEqual({
      status: "failed",
      sentEmailId: 1,
    })
    expect(console.error).toHaveBeenCalled()
  })
})

describe("sendMail recording", () => {
  it("records a sent email with everything that was sent", async () => {
    const attachments = [
      { filename: "list.csv", content: "a,b", contentType: "text/csv" },
    ]

    await sendMail({
      ...MAIL,
      kind: KIND,
      to: "ada@epfl.ch, alan@epfl.ch",
      attachments,
      sentBy: 999999,
      context: { exam_code: "CS-101" },
      links: LINKS,
    })

    expect(saveSentEmail).toHaveBeenCalledWith({
      kind: KIND,
      status: "sent",
      sentBy: 999999,
      recipientsTo: ["ada@epfl.ch", "alan@epfl.ch"],
      recipientsCc: ["cc@epfl.ch"],
      subject: "Subject",
      body: "Body",
      error: null,
      context: { exam_code: "CS-101" },
      attachments,
      links: LINKS,
    })
  })

  it("records the subject as actually sent, with the test prefix", async () => {
    vi.stubEnv("CEREAL_ENV", "test")

    await sendMail({ ...MAIL, kind: KIND })

    expect(saveSentEmail).toHaveBeenCalledWith(
      expect.objectContaining({ subject: "TEST - Subject" }),
    )
  })

  it("records an automatic email without a sender", async () => {
    await sendMail({ ...MAIL, kind: KIND })

    expect(saveSentEmail).toHaveBeenCalledWith(
      expect.objectContaining({ sentBy: null, links: undefined }),
    )
  })

  it("records a failed email with its error, but without the feature links", async () => {
    transporterSendMail.mockRejectedValue(new Error("EHOSTUNREACH"))

    await sendMail({ ...MAIL, kind: KIND, links: LINKS })

    expect(saveSentEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        error: "EHOSTUNREACH",
        links: undefined,
      }),
    )
  })

  it("records a disabled email without the feature links", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("MAIL_ENABLED", "false")

    await sendMail({ ...MAIL, kind: KIND, links: LINKS })

    expect(saveSentEmail).toHaveBeenCalledWith(
      expect.objectContaining({ status: "disabled", links: undefined }),
    )
  })

  it("still reports the email as sent when recording fails", async () => {
    vi.mocked(saveSentEmail).mockRejectedValue(new Error("DB down"))

    const result = await sendMail({ ...MAIL, kind: KIND })

    expect(result).toEqual({ status: "sent", mail: MAIL, sentEmailId: null })
    expect(transporterSendMail).toHaveBeenCalled()
    expect(console.error).toHaveBeenCalled()
  })
})

describe("splitRecipients", () => {
  it.each([
    ["ada@epfl.ch", ["ada@epfl.ch"]],
    ["ada@epfl.ch, alan@epfl.ch", ["ada@epfl.ch", "alan@epfl.ch"]],
    ["ada@epfl.ch;alan@epfl.ch ;", ["ada@epfl.ch", "alan@epfl.ch"]],
    ["", []],
    [undefined, []],
  ])("%s -> %j", (value, expected) => {
    expect(splitRecipients(value)).toEqual(expected)
  })
})
