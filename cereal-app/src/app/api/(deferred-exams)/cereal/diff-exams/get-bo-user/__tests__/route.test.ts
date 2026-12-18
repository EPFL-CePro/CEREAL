// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest"

import { GET } from "@/app/api/(deferred-exams)/cereal/diff-exams/get-bo-user/route"
import { getBOFileRowsForSciper } from "@/areas/deferred-exams/shared/server/files"
import { type BoFileForUser } from "@/areas/deferred-exams/shared/types/bo-file"
import { auth } from "@/auth"

// The BO file and the session are replaced: the analyzer runs for real
vi.mock("@/auth", () => ({ auth: vi.fn() }))
vi.mock("@/areas/deferred-exams/shared/server/files", () => ({
  getBOFileRowsForSciper: vi.fn(),
}))

const mockedAuth = vi.mocked(auth) as unknown as ReturnType<typeof vi.fn>
const mockedRows = vi.mocked(getBOFileRowsForSciper)

function row(decision: string | null): BoFileForUser {
  return {
    SCIPER: 111111,
    "Détails décision commission": decision,
    "codification matière (indépendant du plan)": "CS-101",
  } as BoFileForUser
}

describe("GET /api/cereal/diff-exams/get-bo-user", () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mockedAuth.mockResolvedValue({ user: { sciper: "111111" } })
  })

  it("refuses a request without session", async () => {
    mockedAuth.mockResolvedValue(null)

    const res = await GET()

    expect(res.status).toBe(401)
    expect(mockedRows).not.toHaveBeenCalled()
  })

  it("reads the rows of the session sciper and returns their analysis", async () => {
    const rows = [
      row("Tiers temps supplémentaire pour les examens écrits."),
      row(null),
    ]
    mockedRows.mockResolvedValue(rows)

    const res = await GET()

    expect(mockedRows).toHaveBeenCalledOnce()
    expect(mockedRows).toHaveBeenCalledWith("111111")
    expect(await res.json()).toEqual({
      boFile: rows,
      accommodations: {
        status: "known",
        accommodations: {
          extraTimePercent: 33.33,
          breaksCapPercent: null,
          tablet: false,
          validUntil: null,
        },
      },
    })
  })

  it("returns no accommodations when no BO file is uploaded", async () => {
    mockedRows.mockResolvedValue(null)

    const res = await GET()

    expect(await res.json()).toEqual({ boFile: null, accommodations: null })
  })

  it("returns an error when the BO file cannot be read", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    mockedRows.mockRejectedValue(new Error("NAS down"))

    const res = await GET()

    expect(res.status).toBe(500)
  })
})
