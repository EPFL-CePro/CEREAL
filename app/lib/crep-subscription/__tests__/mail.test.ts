import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  type CrepSubscriptionEmail,
  sendCrepSubscriptionConfirmationEmail,
} from "@/app/lib/crep-subscription/mail"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"

vi.mock("@/app/lib/mail/send-templated-mail", () => ({
  sendTemplatedMail: vi.fn(),
}))

const email: CrepSubscriptionEmail = {
  examCode: "CS-101",
  examName: "Intro (Ada Lovelace)",
  examDate: "2026-12-18",
  desiredDate: "2026-12-17",
  contact: { firstname: "Ada", lastname: "Lovelace", email: "ada@epfl.ch" },
  authorizedPersonEmails: ["alan@epfl.ch", "grace@epfl.ch"],
  files: [
    {
      file_name: "exam.pdf",
      exam_students: 120,
      exam_pages: 8,
      paper_format: "A3",
      paper_color: "greyscale",
      print: "recto-verso",
      need_scan: true,
    },
  ],
  remark: "Please staple",
  status: "registered",
  registrantEmail: "registrant@epfl.ch",
}

// Context given to the template
function sentContext() {
  return vi.mocked(sendTemplatedMail).mock.calls[0][1]
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe("sendCrepSubscriptionConfirmationEmail", () => {
  it("sends the printing confirmation with the registration data", async () => {
    await sendCrepSubscriptionConfirmationEmail(email)

    expect(sendTemplatedMail).toHaveBeenCalledWith(
      "crep_printing_confirmation",
      {
        attentionPrefix: "",
        attentionBlock: "",
        course: "CS-101 - Intro (Ada Lovelace)",
        examDate: "2026-12-18",
        desiredDate: "2026-12-17",
        contact: "Ada Lovelace (ada@epfl.ch)",
        authorizedPersonsLine:
          "- Authorized persons: alan@epfl.ch, grace@epfl.ch",
        files:
          "\n    - exam.pdf — 120 copies × 8 pages, Saddle stitch (A3), greyscale, recto-verso, scan",
        remarkLine: "- Additional remarks: Please staple",
        "registrant.email": "registrant@epfl.ch",
      },
    )
  })

  it("leaves out the empty optional lines", async () => {
    await sendCrepSubscriptionConfirmationEmail({
      ...email,
      authorizedPersonEmails: [],
      remark: null,
    })

    expect(sentContext()).toMatchObject({
      authorizedPersonsLine: "",
      remarkLine: "",
    })
  })

  it("describes a reserved file that is not uploaded yet", async () => {
    await sendCrepSubscriptionConfirmationEmail({
      ...email,
      status: "reserved",
      files: [{ ...email.files[0], file_name: null }],
    })

    expect(sentContext().files).toContain("File not uploaded yet")
    expect(sentContext().attentionPrefix).toBe("")
  })

  it("asks for attention when the delivery is too soon", async () => {
    await sendCrepSubscriptionConfirmationEmail({
      ...email,
      status: "registered-warning",
    })

    expect(sentContext().attentionPrefix).toBe("REQUIRES ATTENTION - ")
  })

  it("asks for attention when no printing session was found", async () => {
    await sendCrepSubscriptionConfirmationEmail({
      ...email,
      status: "registered-error",
    })

    expect(sentContext().attentionPrefix).toBe("REQUIRES ATTENTION - ")
    expect(sentContext().attentionBlock).toContain(
      "we could not determine a printing session",
    )
  })
})
