import { auth } from "@/auth"
import { hasAnyPermission, type Permission } from "@/lib/auth/route-access"

// The user needs one of the permissions (an admin has them all)
export async function requirePermission(...permissions: Permission[]) {
  const session = await auth()

  if (!session?.user) {
    throw new Error("Unauthorized")
  }
  if (!hasAnyPermission(session.user, permissions)) {
    throw new Error("Forbidden")
  }

  return session.user
}

export async function requireUser() {
  const session = await auth()
  if (!session?.user) {
    throw new Error("Unauthorized")
  }
  return session.user
}
