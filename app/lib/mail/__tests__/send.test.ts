import nodemailer from "nodemailer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { isMailEnabled, sendMail } from "../send"

vi.mock("nodemailer", () => ({
  default: { createTransport: vi.fn() },
}))

const transporterSendMail = vi.fn()

const MAIL = {
  to: "ada@epfl.ch",
  subject: "Subject",
  body: "Body",
  cc: "cc@epfl.ch",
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
    const result = await sendMail({ ...MAIL, replyTo: "reply@epfl.ch" })

    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: "smtp.example.com",
      port: 587,
      secure: false,
      auth: { user: "default-user", pass: "default-pass" },
    })
    expect(transporterSendMail).toHaveBeenCalledWith({
      from: "noreply@example.com",
      to: "ada@epfl.ch",
      subject: "Subject",
      text: "Body",
      cc: "cc@epfl.ch",
      replyTo: "reply@epfl.ch",
      attachments: [],
    })
    expect(result).toEqual({ status: "sent", mail: MAIL })
  })

  it("sends with the account it is given", async () => {
    await sendMail({ ...MAIL, account: "deferred_exams" })

    expect(nodemailer.createTransport).toHaveBeenCalledWith(
      expect.objectContaining({
        auth: { user: "deferred-user", pass: "deferred-pass" },
      }),
    )
    expect(transporterSendMail).toHaveBeenCalledWith(
      expect.objectContaining({ from: "deferred@example.com" }),
    )
  })

  it("sends nothing when the emails are disabled", async () => {
    vi.stubEnv("NODE_ENV", "development")
    vi.stubEnv("MAIL_ENABLED", "false")

    expect(await sendMail(MAIL)).toEqual({ status: "disabled" })
    expect(nodemailer.createTransport).not.toHaveBeenCalled()
  })

  it("fails without throwing when the account is not configured", async () => {
    vi.stubEnv("MAIL_DEFERRED_AUTH_PASS", "")

    const result = await sendMail({ ...MAIL, account: "deferred_exams" })

    expect(result).toEqual({ status: "failed" })
    expect(transporterSendMail).not.toHaveBeenCalled()
    expect(console.error).toHaveBeenCalled()
  })

  it("fails without throwing when the SMTP server refuses the email", async () => {
    transporterSendMail.mockRejectedValue(new Error("EHOSTUNREACH"))

    expect(await sendMail(MAIL)).toEqual({ status: "failed" })
    expect(console.error).toHaveBeenCalled()
  })
})
