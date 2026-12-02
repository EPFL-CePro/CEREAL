import { beforeEach, describe, expect, it, vi } from "vitest"

import { requirePermission } from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { auth } from "@/auth"

vi.mock("@/auth", () => ({ auth: vi.fn() }))

function logIn(user: Record<string, unknown> | null) {
  vi.mocked(auth as unknown as () => Promise<unknown>).mockResolvedValue(
    user ? { user } : null,
  )
}

describe("requirePermission", () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it("returns the user when they have the permission", async () => {
    const user = { sciper: "123456", hasSAEAccess: true }
    logIn(user)

    expect(await requirePermission(Permission.SAE)).toBe(user)
  })

  it("accepts a user who has one of several permissions", async () => {
    logIn({ hasSAEAccess: true })
    await expect(
      requirePermission(Permission.SAC, Permission.SAE),
    ).resolves.toBeTruthy()

    logIn({ hasSACAccess: true })
    await expect(
      requirePermission(Permission.SAC, Permission.SAE),
    ).resolves.toBeTruthy()
  })

  it("refuses a user who has none of the permissions", async () => {
    logIn({ hasSAEAccess: true })

    await expect(requirePermission(Permission.SAC)).rejects.toThrow("Forbidden")
  })

  it("refuses a user who is not logged in", async () => {
    logIn(null)

    await expect(requirePermission(Permission.SAE)).rejects.toThrow(
      "Unauthorized",
    )
  })
})
