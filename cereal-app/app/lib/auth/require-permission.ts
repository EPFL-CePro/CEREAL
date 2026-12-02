import { hasAnyPermission, type Permission } from "@/app/lib/auth/route-access"
import { auth } from "@/auth"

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
