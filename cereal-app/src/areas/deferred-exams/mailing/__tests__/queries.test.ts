import { beforeEach, describe, expect, it, vi } from "vitest"

import { getActiveSessionMailings } from "@/areas/deferred-exams/mailing/server/queries"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { fetchMultiplePersonsBySciper } from "@/lib/epfl/epfl-api"
import { type EPFLUser } from "@/lib/epfl/types"
import { prisma } from "@/lib/prisma"

vi.mock("server-only", () => ({}))
vi.mock("@/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/lib/epfl/epfl-api", () => ({
  fetchMultiplePersonsBySciper: vi.fn(),
}))
vi.mock("@/lib/prisma", () => ({
  prisma: { deferred_mailing: { findMany: vi.fn() } },
}))

const mailing = (id: number, createdBy: number) => ({
  id,
  session_id: 1,
  exam_date: new Date("2026-07-06T00:00:00Z"),
  file_name: "deferred.xlsx",
  row_count: 2,
  created_by: createdBy,
  created_at: new Date("2026-07-01T08:00:00Z"),
  emails: [
    {
      sent_email_id: id * 10,
      mailing_id: id,
      student_email: "ada@epfl.ch",
      exam_code: "MATH-101",
      start_time: "08:15",
      end_time: "10:15",
      room: "CE 1 3",
      sent_email: { sent_at: new Date("2026-07-01T08:00:05Z") },
    },
  ],
})

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(prisma.deferred_mailing.findMany).mockResolvedValue([
    mailing(3, 111111),
    mailing(2, 222222),
    mailing(1, 111111),
  ])
})

describe("getActiveSessionMailings", () => {
  it("gives the mailings with their convocations and the admins", async () => {
    vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
      { id: "111111", firstname: "Grace", lastname: "Hopper" },
    ] as unknown as EPFLUser[])

    const mailings = await getActiveSessionMailings()

    expect(requirePermission).toHaveBeenCalledWith(Permission.ADMIN)
    expect(fetchMultiplePersonsBySciper).toHaveBeenCalledWith("111111,222222")
    // The sciper replaces a name that is unknown
    expect(mailings.map(({ createdBy }) => createdBy)).toEqual([
      "Grace Hopper",
      "222222",
      "Grace Hopper",
    ])
    expect(mailings[0]).toMatchObject({
      examDate: "2026-07-06",
      rowCount: 2,
      convocations: [{ id: 30, email: "ada@epfl.ch", room: "CE 1 3" }],
    })
  })

  it("still gives the mailings when the EPFL API is unreachable", async () => {
    vi.mocked(fetchMultiplePersonsBySciper).mockRejectedValue(new Error("down"))

    const mailings = await getActiveSessionMailings()

    expect(mailings.map(({ createdBy }) => createdBy)).toEqual([
      "111111",
      "222222",
      "111111",
    ])
  })
})
