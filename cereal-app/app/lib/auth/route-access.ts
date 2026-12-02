export interface AccessUser {
  isAdmin?: boolean
  hasCrepAccess?: boolean
  hasSACAccess?: boolean
  hasSAEAccess?: boolean
}

export enum Permission {
  ADMIN = "admin",
  CREP = "crep",
  SAC = "sac",
  SAE = "sae",
}

export function hasPermission(
  user: AccessUser,
  permission: Permission,
): boolean {
  // If user is admin, he can access anything.
  if (user.isAdmin) {
    return true
  }

  switch (permission) {
    case Permission.CREP:
      return Boolean(user.hasCrepAccess)
    case Permission.SAC:
      return Boolean(user.hasSACAccess)
    case Permission.SAE:
      return Boolean(user.hasSAEAccess)
    case Permission.ADMIN:
      return false
  }
}

// True when the user has at least one of the permissions
export function hasAnyPermission(
  user: AccessUser,
  permissions: Permission[],
): boolean {
  return permissions.some((permission) => hasPermission(user, permission))
}

interface ProtectedRoute {
  path: string
  includeSubPages?: boolean // Protects everything below the path (ex: /admin/users)
  permissions: Permission[] // The user needs one of them
}

// Routes that need a permission. Anybody can access to route that doesn't exist here.
const PROTECTED_ROUTES: ProtectedRoute[] = [
  { path: "/crep", permissions: [Permission.CREP] },
  {
    path: "/sac-absences",
    includeSubPages: true,
    permissions: [Permission.SAC, Permission.SAE],
  },
  { path: "/admin", includeSubPages: true, permissions: [Permission.ADMIN] },
  { path: "/exams", includeSubPages: true, permissions: [Permission.ADMIN] },
  {
    path: "/deferred-session",
    includeSubPages: true,
    permissions: [Permission.ADMIN],
  },
]

function isRouteConcerned(route: ProtectedRoute, pathname: string): boolean {
  const isSamePage = pathname === route.path
  const isSubPage =
    Boolean(route.includeSubPages) && pathname.startsWith(`${route.path}/`)

  return isSamePage || isSubPage
}

export function canAccessRoute(user: AccessUser, pathname: string): boolean {
  const protectedRoute = PROTECTED_ROUTES.find((route) =>
    isRouteConcerned(route, pathname),
  )

  if (!protectedRoute) return true

  return hasAnyPermission(user, protectedRoute.permissions)
}
