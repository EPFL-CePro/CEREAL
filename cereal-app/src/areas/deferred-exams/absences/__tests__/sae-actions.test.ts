import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  getAbsenceAccommodations,
  getAbsenceIdsToReview,
  saveSaeAccommodations,
} from "@/areas/deferred-exams/absences/sae-actions"
import {
  getBOFileDecisionsBySciper,
  getBOFileRowsForSciper,
} from "@/areas/deferred-exams/shared/server/files"
import { type BoFileForUser } from "@/areas/deferred-exams/shared/types/bo-file"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"

// The database, the BO file and the session are replaced: the analyzer runs for real
vi.mock("@/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/areas/deferred-exams/shared/server/files", () => ({
  getBOFileRowsForSciper: vi.fn(),
  getBOFileDecisionsBySciper: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: {
    exam_student_absence: {
      findUnique: vi.fn(),
      findMany: vi.fn(),
      update: vi.fn(),
    },
    deferred_exam_registration: { update: vi.fn() },
    deferred_session_exam: { findMany: vi.fn() },
    $transaction: vi.fn(),
  },
}))

const absenceFindUnique = vi.mocked(prisma.exam_student_absence.findUnique)
const absenceFindMany = vi.mocked(prisma.exam_student_absence.findMany)
const absenceUpdate = vi.mocked(prisma.exam_student_absence.update)
const registrationUpdate = vi.mocked(prisma.deferred_exam_registration.update)
const sessionExamFindMany = vi.mocked(prisma.deferred_session_exam.findMany)
const transaction = vi.mocked(prisma.$transaction)
const boRows = vi.mocked(getBOFileRowsForSciper)

const THIRD_TIME = "Tiers temps supplémentaire pour les examens écrits."

const NOT_REVIEWED = {
  sae_extra_time_percent: null,
  sae_breaks_cap_percent: null,
  sae_reviewed_at: null,
  sae_reviewed_by: null,
}

function registration(id: number, code: string, tablet: boolean | null) {
  return {
    id,
    exam_code: code,
    exam_name: `Exam ${code}`,
    exam_date: new Date("2026-06-03"),
    tablet_requested: tablet,
  }
}

function boRow(decision: string | null) {
  return {
    SCIPER: 111111,
    "Détails décision commission": decision,
  } as BoFileForUser
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(requirePermission).mockResolvedValue({
    sciper: "222222",
  } as Awaited<ReturnType<typeof requirePermission>>)
  sessionExamFindMany.mockResolvedValue([])
})

describe("getAbsenceAccommodations", () => {
  it("is open to the SAE only (and the admins), not to the SAC", async () => {
    absenceFindUnique.mockResolvedValue({
      id: 1,
      sciper: 111111,
      ...NOT_REVIEWED,
      deferred_exam_registration: [],
    } as never)
    boRows.mockResolvedValue([])

    await getAbsenceAccommodations(1)

    expect(requirePermission).toHaveBeenCalledWith(Permission.SAE)
  })

  it("gives the decisions, their analysis and the display of each exam", async () => {
    absenceFindUnique.mockResolvedValue({
      id: 1,
      sciper: 111111,
      ...NOT_REVIEWED,
      deferred_exam_registration: [
        registration(10, "CS-101", true),
        registration(11, "MATH-101", null),
      ],
    } as never)
    boRows.mockResolvedValue([
      boRow(THIRD_TIME),
      boRow(THIRD_TIME),
      boRow(null),
    ])
    sessionExamFindMany.mockResolvedValue([
      { exam_code: "CS-101", day: { date: new Date("2027-01-20T00:00:00Z") } },
      { exam_code: "CS-101", day: { date: new Date("2027-01-25T00:00:00Z") } },
    ] as never)

    const result = await getAbsenceAccommodations(1)

    expect(boRows).toHaveBeenCalledOnce()
    expect(boRows).toHaveBeenCalledWith("111111")
    expect(result.decisions).toEqual([THIRD_TIME])
    expect(result.analysis).toMatchObject({ status: "known" })
    expect(result.saeDecision.reviewedAt).toBeNull()
    expect(result.registrations).toMatchObject([
      {
        id: 10,
        deferredExamDate: "2027-01-25",
        display: {
          status: "reviewed",
          source: "bo",
          badges: ["+33%", "Tablet"],
        },
      },
      {
        id: 11,
        deferredExamDate: null,
        display: { status: "reviewed", source: "bo", badges: ["+33%"] },
      },
    ])
  })

  it("looks for the deferred exam dates in the active session only", async () => {
    absenceFindUnique.mockResolvedValue({
      id: 1,
      sciper: 111111,
      ...NOT_REVIEWED,
      deferred_exam_registration: [
        registration(10, "CS-101", null),
        registration(11, "CS-101", null),
      ],
    } as never)
    boRows.mockResolvedValue([])

    await getAbsenceAccommodations(1)

    expect(sessionExamFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          exam_code: { in: ["CS-101"] },
          day: { session: { is_active: true } },
        },
      }),
    )
  })

  it("uses the decision of the SAE, read from the decimals of the database", async () => {
    const reviewedAt = new Date("2026-12-10T10:00:00Z")
    absenceFindUnique.mockResolvedValue({
      id: 1,
      sciper: 111111,
      sae_extra_time_percent: { toString: () => "25.00" },
      sae_breaks_cap_percent: null,
      sae_reviewed_at: reviewedAt,
      sae_reviewed_by: 222222,
      deferred_exam_registration: [registration(10, "CS-101", false)],
    } as never)
    boRows.mockResolvedValue(null)

    const result = await getAbsenceAccommodations(1)

    expect(result.decisions).toBeNull()
    expect(result.analysis).toBeNull()
    expect(result.saeDecision).toEqual({
      reviewedAt,
      reviewedBy: 222222,
      extraTimePercent: 25,
      breaksCapPercent: null,
    })
    expect(result.registrations[0].display).toMatchObject({
      status: "reviewed",
      source: "sae",
      badges: ["+25%"],
    })
  })

  it("refuses an unknown absence", async () => {
    absenceFindUnique.mockResolvedValue(null)

    await expect(getAbsenceAccommodations(1)).rejects.toThrow("not found")
  })

  it("refuses a user without the permission", async () => {
    vi.mocked(requirePermission).mockRejectedValue(new Error("Forbidden"))

    await expect(getAbsenceAccommodations(1)).rejects.toThrow("Forbidden")
    expect(absenceFindUnique).not.toHaveBeenCalled()
  })
})

describe("getAbsenceIdsToReview", () => {
  const UNKNOWN_DECISION = "Tablette : modalités à définir avec l'enseignant."

  function absence(
    id: number,
    sciper: number,
    examCodes: string[],
    review = NOT_REVIEWED,
  ) {
    return {
      id,
      sciper,
      ...review,
      deferred_exam_registration: examCodes.map((code) => ({
        exam_code: code,
        tablet_requested: null,
      })),
    }
  }

  it("is open to the SAE only (and the admins)", async () => {
    absenceFindMany.mockResolvedValue([])
    vi.mocked(getBOFileDecisionsBySciper).mockResolvedValue(new Map())

    await getAbsenceIdsToReview()

    expect(requirePermission).toHaveBeenCalledWith(Permission.SAE)
  })

  it("lists the absences with an exam to review, reading the BO file once", async () => {
    absenceFindMany.mockResolvedValue([
      absence(1, 111111, ["CS-101"]), // known decision
      absence(2, 222222, ["CS-101"]), // unknown decision
      absence(3, 333333, ["CS-101"]), // not in the BO file: no rights
      absence(4, 222222, ["CS-101"], {
        sae_extra_time_percent: null,
        sae_breaks_cap_percent: null,
        sae_reviewed_at: new Date("2026-12-10T10:00:00Z"),
        sae_reviewed_by: 222222,
      } as never), // unknown decision, reviewed by the SAE
    ] as never)
    vi.mocked(getBOFileDecisionsBySciper).mockResolvedValue(
      new Map([
        ["111111", [THIRD_TIME, null]],
        ["222222", [UNKNOWN_DECISION]],
      ]),
    )

    expect(await getAbsenceIdsToReview()).toEqual([2])
    expect(getBOFileDecisionsBySciper).toHaveBeenCalledOnce()
    expect(absenceFindMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { deferred_exam_registration: { some: {} } },
      }),
    )
  })

  it("checks the end of the rights against the planned deferred exams", async () => {
    absenceFindMany.mockResolvedValue([
      absence(1, 111111, ["CS-101"]), // planned before the end of the rights
      absence(2, 111111, ["MATH-101"]), // planned after the end of the rights
      absence(3, 111111, ["PHYS-101"]), // not planned yet
    ] as never)
    vi.mocked(getBOFileDecisionsBySciper).mockResolvedValue(
      new Map([
        [
          "111111",
          [
            "Tablette : utilisation d'une tablette. Valable jusqu'au 30 juillet 2027.",
          ],
        ],
      ]),
    )
    sessionExamFindMany.mockResolvedValue([
      { exam_code: "CS-101", day: { date: new Date("2027-01-20T00:00:00Z") } },
      {
        exam_code: "MATH-101",
        day: { date: new Date("2027-08-20T00:00:00Z") },
      },
    ] as never)

    expect(await getAbsenceIdsToReview()).toEqual([2, 3])
    expect(sessionExamFindMany).toHaveBeenCalledOnce()
  })

  it("lists every absence with exams when no BO file is uploaded", async () => {
    absenceFindMany.mockResolvedValue([absence(1, 111111, ["CS-101"])] as never)
    vi.mocked(getBOFileDecisionsBySciper).mockResolvedValue(null)

    expect(await getAbsenceIdsToReview()).toEqual([1])
  })

  it("refuses a user without the permission", async () => {
    vi.mocked(requirePermission).mockRejectedValue(new Error("Forbidden"))

    await expect(getAbsenceIdsToReview()).rejects.toThrow("Forbidden")
    expect(absenceFindMany).not.toHaveBeenCalled()
  })
})

describe("saveSaeAccommodations", () => {
  const TABLETS = [
    { registrationId: 10, tabletRequested: true },
    { registrationId: 11, tabletRequested: false },
  ]

  beforeEach(() => {
    absenceFindUnique.mockResolvedValue({
      id: 1,
      deferred_exam_registration: [{ id: 10 }, { id: 11 }],
    } as never)
    absenceUpdate.mockReturnValue("absence update" as never)
    registrationUpdate.mockImplementation(
      (args) => `registration ${args.where.id}` as never,
    )
  })

  it("is open to the SAE only (and the admins)", async () => {
    await saveSaeAccommodations(1, {
      extraTimePercent: null,
      breaksCapPercent: null,
      tablets: TABLETS,
    })

    expect(requirePermission).toHaveBeenCalledWith(Permission.SAE)
  })

  it("saves the decision, who took it and the tablet of each exam at once", async () => {
    await saveSaeAccommodations(1, {
      extraTimePercent: 33.33,
      breaksCapPercent: 20,
      tablets: TABLETS,
    })

    expect(absenceUpdate).toHaveBeenCalledWith({
      where: { id: 1 },
      data: {
        sae_extra_time_percent: 33.33,
        sae_breaks_cap_percent: 20,
        sae_reviewed_at: expect.any(Date),
        sae_reviewed_by: 222222,
      },
    })
    expect(registrationUpdate).toHaveBeenCalledWith({
      where: { id: 10 },
      data: { tablet_requested: true },
    })
    expect(registrationUpdate).toHaveBeenCalledWith({
      where: { id: 11 },
      data: { tablet_requested: false },
    })
    expect(transaction).toHaveBeenCalledWith([
      "absence update",
      "registration 10",
      "registration 11",
    ])
  })

  it.each([0.29, 14.29, 100])("accepts the percent %j", async (percent) => {
    await saveSaeAccommodations(1, {
      extraTimePercent: percent,
      breaksCapPercent: percent,
      tablets: TABLETS,
    })

    expect(transaction).toHaveBeenCalledOnce()
  })

  it.each([0, -5, 100.01, 12.345, Number.NaN])(
    "refuses the percent %j",
    async (percent) => {
      await expect(
        saveSaeAccommodations(1, {
          extraTimePercent: percent,
          breaksCapPercent: null,
          tablets: TABLETS,
        }),
      ).rejects.toThrow("percent")
      await expect(
        saveSaeAccommodations(1, {
          extraTimePercent: null,
          breaksCapPercent: percent,
          tablets: TABLETS,
        }),
      ).rejects.toThrow("percent")
      expect(transaction).not.toHaveBeenCalled()
    },
  )

  it.each([
    ["a missing exam", [TABLETS[0]]],
    [
      "an exam of another absence",
      [...TABLETS, { registrationId: 99, tabletRequested: true }],
    ],
    ["the same exam twice", [TABLETS[0], TABLETS[0]]],
    ["no answer", [TABLETS[0], { registrationId: 11, tabletRequested: null }]],
  ])("refuses %s in the tablets", async (_, tablets) => {
    await expect(
      saveSaeAccommodations(1, {
        extraTimePercent: null,
        breaksCapPercent: null,
        tablets: tablets as typeof TABLETS,
      }),
    ).rejects.toThrow("tablet")
    expect(transaction).not.toHaveBeenCalled()
  })

  it("refuses an unknown absence", async () => {
    absenceFindUnique.mockResolvedValue(null)

    await expect(
      saveSaeAccommodations(1, {
        extraTimePercent: null,
        breaksCapPercent: null,
        tablets: [],
      }),
    ).rejects.toThrow("not found")
  })

  it("refuses a user without the permission", async () => {
    vi.mocked(requirePermission).mockRejectedValue(new Error("Forbidden"))

    await expect(
      saveSaeAccommodations(1, {
        extraTimePercent: null,
        breaksCapPercent: null,
        tablets: TABLETS,
      }),
    ).rejects.toThrow("Forbidden")
    expect(absenceFindUnique).not.toHaveBeenCalled()
  })
})
