// @vitest-environment node
import { type NextRequest } from "next/server"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/crep/route"
import { schedulePrint } from "@/areas/crep/register/utils/print-schedule"
import { sendCrepSubscriptionConfirmationEmail } from "@/areas/crep/shared/mail"
import {
  deleteExamFolder,
  uploadExamFiles,
} from "@/areas/crep/shared/server/exam-files"
import { insertExamForPrint } from "@/areas/crep/shared/server/queries"
import { auth } from "@/auth"
import {
  fetchMultiplePersonsBySciper,
  fetchPersonBySciper,
  validateFinancialCenter,
} from "@/lib/epfl/epfl-api"
import { prisma } from "@/lib/prisma"

// Everything around the endpoint is replaced: only its logic is tested
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/lib/epfl/epfl-api", () => ({
  validateFinancialCenter: vi.fn(),
  fetchMultiplePersonsBySciper: vi.fn(),
  fetchPersonBySciper: vi.fn(),
}))
vi.mock("@/areas/crep/register/utils/print-schedule", () => ({
  schedulePrint: vi.fn(),
}))
vi.mock("@/areas/crep/shared/server/queries", () => ({
  insertExamForPrint: vi.fn(),
}))
vi.mock("@/areas/crep/shared/mail", () => ({
  sendCrepSubscriptionConfirmationEmail: vi.fn(),
}))
vi.mock("@/areas/crep/shared/server/exam-files", () => ({
  uploadExamFiles: vi.fn(),
  deleteExamFolder: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { crep: { delete: vi.fn() } },
}))

const specs = {
  exam_students: 120,
  exam_pages: 8,
  paper_format: "A3",
  paper_color: "greyscale",
  print: "recto-verso",
  need_scan: true,
}

// Far in the future: the dates must be after today
const formData = {
  course: {
    exam: {
      code: "CS-101",
      title: "Intro",
      teachers: [{ firstname: "Ada", name: "Lovelace" }],
    },
  },
  examDate: "2099-12-18",
  desiredDeliveryDate: "2099-12-17",
  isReserved: false,
  files: [{ specs }],
  financialCenter: "1234",
  contact: "123456",
  authorizedPersons: ["654321"],
  remark: "",
}

const pdf = () => new File(["%PDF"], "exam.pdf", { type: "application/pdf" })
const printDate = new Date("2099-12-16T08:00:00Z")

// The request sent by RegisterForm: the form as JSON and the PDFs apart
function request(data: object = formData, files: File[] = [pdf()]) {
  const body = new FormData()
  body.append("data", JSON.stringify(data))
  files.forEach((file) => body.append("files", file))
  return new Request("http://localhost/api/crep", {
    method: "POST",
    body,
  }) as unknown as NextRequest
}

async function post(req = request()) {
  const res = await POST(req)
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.mocked(auth).mockResolvedValue({
    user: { email: "registrant@epfl.ch" },
  } as never)
  vi.mocked(validateFinancialCenter).mockResolvedValue(true)
  vi.mocked(fetchPersonBySciper).mockResolvedValue({
    id: 123456,
    firstname: "Ada",
    lastname: "Lovelace",
    email: "ada@epfl.ch",
  } as never)
  vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
    {
      id: 654321,
      firstname: "Alan",
      lastname: "Turing",
      email: "alan@epfl.ch",
    },
  ] as never)
  vi.mocked(schedulePrint).mockResolvedValue({
    printDate,
    status: "registered",
  })
  vi.mocked(insertExamForPrint).mockResolvedValue(42)
  vi.mocked(uploadExamFiles).mockResolvedValue([])
  vi.mocked(deleteExamFolder).mockResolvedValue(undefined)
  vi.mocked(sendCrepSubscriptionConfirmationEmail).mockResolvedValue({
    status: "sent",
    mail: { to: "", cc: "", subject: "", body: "" },
    sentEmailId: 1,
  })
})

describe("POST /api/crep", () => {
  it("refuses a request without session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never)

    const { status } = await post()

    expect(status).toBe(401)
    expect(insertExamForPrint).not.toHaveBeenCalled()
  })

  it("returns the field errors and saves nothing when the form is invalid", async () => {
    const { status, body } = await post(
      request({ ...formData, financialCenter: "FC12" }),
    )

    expect(status).toBe(400)
    expect(body.fieldErrors.financialCenter).toEqual([
      "Insert a correct financial center.",
    ])
    expect(insertExamForPrint).not.toHaveBeenCalled()
  })

  it("pairs each PDF with its print settings", async () => {
    // Two settings but one PDF: the second file is missing
    const { status, body } = await post(
      request({ ...formData, files: [{ specs }, { specs }] }),
    )

    expect(status).toBe(400)
    expect(body.fieldErrors.files).toEqual(["Please upload at least one file."])
  })

  it("rejects a financial center that does not exist", async () => {
    vi.mocked(validateFinancialCenter).mockResolvedValue(false)

    const { status, body } = await post()

    expect(status).toBe(400)
    expect(body.fieldErrors.financialCenter).toEqual([
      "Please enter a valid financial center.",
    ])
    expect(insertExamForPrint).not.toHaveBeenCalled()
  })

  it("returns 503 when the financial center can not be verified", async () => {
    vi.mocked(validateFinancialCenter).mockResolvedValue("EPFL API unreachable")

    const { status } = await post()

    expect(status).toBe(503)
    expect(insertExamForPrint).not.toHaveBeenCalled()
  })

  it("inserts the exam and its files with the scheduled print date", async () => {
    const { status, body } = await post()

    expect(status).toBe(200)
    expect(body).toEqual({
      success: true,
      examCode: "CS-101",
      status: "registered",
    })
    expect(schedulePrint).toHaveBeenCalledWith({
      desiredDeliveryDate: "2099-12-17",
      totalCopies: 120,
      isReserved: false,
    })
    expect(insertExamForPrint).toHaveBeenCalledWith(
      {
        exam_name: "Intro (Ada Lovelace)",
        exam_code: "CS-101",
        exam_date: new Date("2099-12-18"),
        print_date: printDate,
        contact: JSON.stringify({
          id: 123456,
          email: "ada@epfl.ch",
          firstname: "Ada",
          lastname: "Lovelace",
        }),
        authorized_persons: JSON.stringify([
          { id: 654321, email: "alan@epfl.ch", name: "Alan Turing" },
        ]),
        remark: null,
        status: "registered",
        registered_by: "registrant@epfl.ch",
        financial_center: "1234",
        desired_date: new Date("2099-12-17"),
      },
      [{ file_name: "exam.pdf", ...specs }],
    )
  })

  it("uploads the PDFs in the folder of the exam", async () => {
    await post()

    expect(uploadExamFiles).toHaveBeenCalledWith(
      [expect.objectContaining({ name: "exam.pdf" })],
      "42_CS-101_Lovelace_2099-12-17",
    )
  })

  it("does not fetch the authorized persons when there is none", async () => {
    await post(request({ ...formData, authorizedPersons: [] }))

    expect(fetchMultiplePersonsBySciper).not.toHaveBeenCalled()
    expect(insertExamForPrint).toHaveBeenCalledWith(
      expect.objectContaining({ authorized_persons: "[]" }),
      expect.anything(),
    )
  })

  it("registers a reserved exam without uploading anything", async () => {
    vi.mocked(schedulePrint).mockResolvedValue({
      printDate,
      status: "reserved",
    })

    const { status } = await post(
      request({ ...formData, isReserved: true }, []),
    )

    expect(status).toBe(200)
    expect(insertExamForPrint).toHaveBeenCalledWith(expect.anything(), [
      { file_name: null, ...specs },
    ])
    expect(uploadExamFiles).not.toHaveBeenCalled()
  })

  it("removes the exam and its folder when the upload fails", async () => {
    vi.mocked(uploadExamFiles).mockRejectedValue(new Error("NAS down"))

    const { status } = await post()

    expect(status).toBe(500)
    expect(deleteExamFolder).toHaveBeenCalledWith(
      "42_CS-101_Lovelace_2099-12-17",
    )
    expect(prisma.crep.delete).toHaveBeenCalledWith({ where: { id: 42 } })
    expect(sendCrepSubscriptionConfirmationEmail).not.toHaveBeenCalled()
  })

  it("sends the confirmation email with the registration data", async () => {
    await post()

    expect(sendCrepSubscriptionConfirmationEmail).toHaveBeenCalledWith({
      examCode: "CS-101",
      examName: "Intro (Ada Lovelace)",
      examDate: "2099-12-18",
      desiredDate: "2099-12-17",
      contact: { firstname: "Ada", lastname: "Lovelace", email: "ada@epfl.ch" },
      authorizedPersonEmails: ["alan@epfl.ch"],
      files: [{ file_name: "exam.pdf", ...specs }],
      remark: null,
      status: "registered",
      registrantEmail: "registrant@epfl.ch",
    })
  })

  it("keeps the registration and warns when the email is not sent", async () => {
    vi.mocked(sendCrepSubscriptionConfirmationEmail).mockResolvedValue({
      status: "failed",
      sentEmailId: 1,
    })

    const { status, body } = await post()

    expect(status).toBe(200)
    expect(body.success).toBe(true)
    expect(body.warning).toBe(
      "Your exam has been registered, but the confirmation email could not be sent.",
    )
  })
})
