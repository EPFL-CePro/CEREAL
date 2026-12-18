// @vitest-environment node
import { NextRequest } from "next/server"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { POST } from "@/app/api/(archiving)/digital-archiving/unzip/route"
import { sendArchivingConfirmationEmail } from "@/areas/archiving/digital-archiving/mail"
import {
  createCourseDir,
  createUploadDir,
  removeFailedUpload,
} from "@/areas/archiving/digital-archiving/server/folders"
import {
  giveToArchiveOwner,
  grantTeachersFullControl,
} from "@/areas/archiving/digital-archiving/server/permissions"
import {
  extractPdfs,
  listZipEntries,
  listZipSymlinks,
  saveZip,
} from "@/areas/archiving/digital-archiving/server/zip"
import { auth } from "@/auth"

// Read by the route when it is imported
vi.hoisted(() => {
  process.env.ARCHIVE_EXAMS_DIR = "/nas/archives"
})

// The NAS, unzip, the EPFL APIs and the mail are replaced: the paths and the checks stay real
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/areas/archiving/digital-archiving/mail", () => ({
  sendArchivingConfirmationEmail: vi.fn(),
}))
vi.mock("@/areas/archiving/digital-archiving/server/permissions", () => ({
  giveToArchiveOwner: vi.fn(),
  grantTeachersFullControl: vi.fn(),
}))
vi.mock(
  import("@/areas/archiving/digital-archiving/server/folders"),
  async (importOriginal) => ({
    ...(await importOriginal()),
    createCourseDir: vi.fn(),
    createUploadDir: vi.fn(),
    removeFailedUpload: vi.fn(),
  }),
)

vi.mock(
  import("@/areas/archiving/digital-archiving/server/zip"),
  async (importOriginal) => ({
    ...(await importOriginal()),
    saveZip: vi.fn(),
    listZipEntries: vi.fn(),
    listZipSymlinks: vi.fn(),
    extractPdfs: vi.fn(),
  }),
)

const coursePath = "CS/2025-2026/CS-4XX/CS-433"
const courseDir = `/nas/archives/${coursePath}`
const uploadDir = `${courseDir}/2026_01_15_115900`

const query = {
  academicYear: "2025-2026",
  courseCode: "CS-433",
  courseTitle: "Machine learning",
  numberCopies: "2",
  papersManagement: "repro_destroy",
}

// The request sent by DigitalArchivingForm: the form in the query, the ZIP as body
function request(
  params: Record<string, string> = query,
  fileName = "exam.zip",
) {
  return new NextRequest(
    `http://localhost/api/digital-archiving/unzip?${new URLSearchParams(params)}`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/zip",
        "X-Archive-Name": encodeURIComponent(fileName),
      },
      body: new Blob(["zip"]),
    },
  )
}

async function post(req = request()) {
  const res = await POST(req)
  return { status: res.status, body: await res.json() }
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.mocked(auth).mockResolvedValue({
    user: { email: "teacher@epfl.ch" },
  } as never)
  vi.mocked(saveZip).mockResolvedValue(undefined)
  vi.mocked(listZipEntries).mockResolvedValue(["a.pdf", "scans/b.pdf"])
  vi.mocked(listZipSymlinks).mockResolvedValue([])
  vi.mocked(createCourseDir).mockResolvedValue([courseDir])
  vi.mocked(createUploadDir).mockResolvedValue(uploadDir)
  vi.mocked(extractPdfs).mockResolvedValue(undefined)
  vi.mocked(giveToArchiveOwner).mockResolvedValue(undefined)
  vi.mocked(grantTeachersFullControl).mockResolvedValue(true)
  vi.mocked(sendArchivingConfirmationEmail).mockResolvedValue({
    status: "sent",
    mail: { to: "", cc: "", subject: "", body: "" },
    sentEmailId: 1,
  })
})

describe("POST /api/digital-archiving/unzip", () => {
  it("refuses a request without session", async () => {
    vi.mocked(auth).mockResolvedValue(null as never)

    const { status } = await post()

    expect(status).toBe(401)
    expect(saveZip).not.toHaveBeenCalled()
  })

  it("returns the field errors and reads nothing when the form is invalid", async () => {
    const { papersManagement: _, ...withoutPapers } = query

    const { status, body } = await post(request(withoutPapers, "exam.pdf"))

    expect(status).toBe(400)
    expect(body.fieldErrors).toEqual({
      papersManagement: ["Please choose a papers management method."],
      fileName: ["Only ZIP files are accepted."],
    })
    expect(saveZip).not.toHaveBeenCalled()
  })

  it("refuses a course code without archive path", async () => {
    const { status, body } = await post(
      request({ ...query, courseCode: "CS433" }),
    )

    expect(status).toBe(400)
    expect(body.fieldErrors.course).toEqual(["This course cannot be archived."])
    expect(saveZip).not.toHaveBeenCalled()
  })

  it("touches nothing on the NAS when the number of PDFs differs", async () => {
    vi.mocked(listZipEntries).mockResolvedValue(["a.pdf"])

    const { status, body } = await post()

    expect(status).toBe(400)
    expect(body.error).toBe(
      "Expected 2 PDFs (number of copies), found 1 in the ZIP.",
    )
    expect(createCourseDir).not.toHaveBeenCalled()
  })

  it("touches nothing on the NAS when the ZIP contains a link", async () => {
    vi.mocked(listZipSymlinks).mockResolvedValue(["a.pdf"])

    const { status, body } = await post()

    expect(status).toBe(400)
    expect(body.error).toBe("The ZIP contains a link: a.pdf")
    expect(createCourseDir).not.toHaveBeenCalled()
  })

  it("asks to retry when the course was archived in the same second", async () => {
    vi.mocked(createUploadDir).mockResolvedValue(null)

    const { status } = await post()

    expect(status).toBe(409)
    expect(extractPdfs).not.toHaveBeenCalled()
  })

  it("archives the PDFs in the course folder and gives the rights to the teachers", async () => {
    const { status, body } = await post()

    expect(status).toBe(200)
    expect(body).toMatchObject({
      success: true,
      destination: coursePath,
      numberOfPdfs: 2,
      permissionsGranted: true,
    })
    expect(body.warning).toBeUndefined()
    expect(createCourseDir).toHaveBeenCalledWith(courseDir)
    expect(extractPdfs).toHaveBeenCalledWith(expect.any(String), uploadDir)
    expect(giveToArchiveOwner).toHaveBeenCalledWith(
      "/nas/archives",
      [uploadDir, courseDir],
      uploadDir,
    )
    expect(grantTeachersFullControl).toHaveBeenCalledWith(
      "2025-2026",
      "CS-433",
      coursePath,
      expect.any(String),
    )
  })

  it("sends the confirmation email tfo the user with the papers management", async () => {
    await post()

    expect(sendArchivingConfirmationEmail).toHaveBeenCalledWith({
      registrantEmail: "teacher@epfl.ch",
      courseName: "CS-433 - Machine learning",
      academicYear: "2025-2026",
      pdfsNumber: 2,
      papersManagement: "repro_destroy",
      nasPath: coursePath,
    })
  })

  it("keeps the archive and warns when the email is not sent", async () => {
    vi.mocked(sendArchivingConfirmationEmail).mockResolvedValue({
      status: "failed",
      sentEmailId: 1,
    })

    const { status, body } = await post()

    expect(status).toBe(200)
    expect(body.warning).toBe(
      "Your exam has been archived, but the confirmation email could not be sent.",
    )
    expect(removeFailedUpload).not.toHaveBeenCalled()
  })

  it("removes the upload and answers a neutral error when the extraction fails", async () => {
    vi.mocked(extractPdfs).mockRejectedValue(new Error("Disk full"))

    const { status, body } = await post()

    expect(status).toBe(500)
    expect(body.error).toBe("Internal server error")
    expect(removeFailedUpload).toHaveBeenCalledWith(uploadDir, [courseDir])
    expect(sendArchivingConfirmationEmail).not.toHaveBeenCalled()
  })
})
