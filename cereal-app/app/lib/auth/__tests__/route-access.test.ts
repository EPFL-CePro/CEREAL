import { describe, expect, it } from "vitest"

import {
  canAccessRoute,
  hasAnyPermission,
  hasPermission,
  Permission,
} from "@/app/lib/auth/route-access"

describe("canAccessRoute", () => {
  it("denies the admin route to a user without any role", () => {
    const userWithoutRole = { isAdmin: false }

    expect(canAccessRoute(userWithoutRole, "/admin")).toBe(false)
  })

  it("allows the CREP route to a user with CREP access", () => {
    const crepUser = { hasCrepAccess: true }

    expect(canAccessRoute(crepUser, "/crep")).toBe(true)
  })

  it("allows the SAC route to a user with SAC access", () => {
    const sacUser = { hasSACAccess: true }

    expect(canAccessRoute(sacUser, "/sac-absences")).toBe(true)
  })

  it("denies the deferred session route to a user with SAC access", () => {
    const sacUser = { hasSACAccess: true }

    expect(canAccessRoute(sacUser, "/deferred-session")).toBe(false)
  })

  it("allows the deferred session route to an admin", () => {
    const admin = { isAdmin: true }

    expect(canAccessRoute(admin, "/deferred-session")).toBe(true)
  })

  it("allows a route that is not protected to a user without any role", () => {
    const userWithoutRole = {}

    expect(canAccessRoute(userWithoutRole, "/")).toBe(true)
  })

  it("allows the SAC route to a user with SAE access", () => {
    const saeUser = { hasSAEAccess: true }

    expect(canAccessRoute(saeUser, "/sac-absences")).toBe(true)
  })

  it.each(["/deferred-session", "/admin", "/crep"])(
    "denies %s to a user with SAE access",
    (route) => {
      const saeUser = { hasSAEAccess: true }

      expect(canAccessRoute(saeUser, route)).toBe(false)
    },
  )
})

describe("hasPermission", () => {
  it("gives the SAE permission to a user with SAE access only", () => {
    expect(hasPermission({ hasSAEAccess: true }, Permission.SAE)).toBe(true)
    expect(hasPermission({ hasSAEAccess: true }, Permission.SAC)).toBe(false)
    expect(hasPermission({ hasSACAccess: true }, Permission.SAE)).toBe(false)
  })

  it("gives every permission to an admin", () => {
    expect(hasPermission({ isAdmin: true }, Permission.SAE)).toBe(true)
  })
})

describe("hasAnyPermission", () => {
  it("is true when the user has one of the permissions", () => {
    const permissions = [Permission.SAC, Permission.SAE]

    expect(hasAnyPermission({ hasSACAccess: true }, permissions)).toBe(true)
    expect(hasAnyPermission({ hasSAEAccess: true }, permissions)).toBe(true)
  })

  it("is false when the user has none of the permissions", () => {
    expect(
      hasAnyPermission({ hasCrepAccess: true }, [
        Permission.SAC,
        Permission.SAE,
      ]),
    ).toBe(false)
    expect(hasAnyPermission({ isAdmin: false }, [])).toBe(false)
  })
})
