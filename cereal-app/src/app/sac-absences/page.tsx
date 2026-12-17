import { auth } from "@/auth"
import { SacAbsencesTable } from "@/components/sac-absences/SacAbsencesTable"
import { hasPermission, Permission } from "@/lib/auth/route-access"

export const metadata = {
  title: "SAC - Absences",
}

export default async function Page() {
  const session = await auth()
  if (!session?.user) return

  return (
    <main>
      <SacAbsencesTable
        canTreat={hasPermission(session.user, Permission.SAC)}
        canManageAccommodations={hasPermission(session.user, Permission.SAE)}
      />
    </main>
  )
}
