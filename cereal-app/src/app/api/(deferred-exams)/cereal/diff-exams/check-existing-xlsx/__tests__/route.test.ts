// @vitest-environment node
import { type NextRequest } from "next/server"

import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/(deferred-exams)/cereal/diff-exams/check-existing-xlsx/route"
import {
  getBOFileReadIssues,
  getExistingXLSXFileMetadata,
} from "@/areas/deferred-exams/shared/server/files"
import { auth } from "@/auth"

vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/areas/deferred-exams/shared/server/files", () => ({
  getBOFileReadIssues: vi.fn(),
  getExistingXLSXFileMetadata: vi.fn(),
}))

const mockedAuth = vi.mocked(auth) as unknown as ReturnType<typeof vi.fn>
const mockedMetadata = vi.mocked(getExistingXLSXFileMetadata)
const mockedIssues = vi.mocked(getBOFileReadIssues)

const FILE = {
  name: "bo.xlsx",
  size: 100,
  lastModified: "2026-12-15T10:00:00.000Z",
  firstSheetName: "BO",
  rowCount: 3,
}
const ISSUES = [
  {
    kind: "unreadableValue" as const,
    column: "date séance",
    row: 2,
    value: "12/31/2026",
  },
]

function request(folderName: string) {
  return {
    nextUrl: new URL(
      `http://localhost/api/cereal/diff-exams/check-existing-xlsx?folder_name=${folderName}`,
    ),
  } as NextRequest
}

describe("GET /api/cereal/diff-exams/check-existing-xlsx", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedAuth.mockResolvedValue({ user: { isAdmin: true } })
    mockedMetadata.mockResolvedValue(FILE)
    mockedIssues.mockResolvedValue(ISSUES)
  })

  it("refuses a user who is not admin", async () => {
    mockedAuth.mockResolvedValue({ user: { isAdmin: false } })

    const res = await GET(request("BO"))

    expect(res.status).toBe(401)
    expect(mockedIssues).not.toHaveBeenCalled()
  })

  it("returns the BO file with its issues", async () => {
    const res = await GET(request("BO"))

    expect(await res.json()).toEqual({ file: FILE, issues: ISSUES })
  })

  it("does not check another folder", async () => {
    const res = await GET(request("OTHER"))

    expect(await res.json()).toEqual({ file: FILE, issues: null })
    expect(mockedIssues).not.toHaveBeenCalled()
  })

  it("does not check when no BO file is uploaded", async () => {
    mockedMetadata.mockResolvedValue(null)

    const res = await GET(request("BO"))

    expect(await res.json()).toEqual({ file: null, issues: null })
    expect(mockedIssues).not.toHaveBeenCalled()
  })

  it("still returns the file when the check fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    mockedIssues.mockRejectedValue(new Error("Unreadable file"))

    const res = await GET(request("BO"))

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ file: FILE, issues: null })
  })
})
