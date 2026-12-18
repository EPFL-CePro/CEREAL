import { SacAbsencesTable } from "@/areas/deferred-exams/absences/components/SacAbsencesTable"
import { auth } from "@/auth"
import { hasPermission, Permission } from "@/lib/auth/route-access"

export const metadata = {
  title: "Deferred exams - Absences & accommodations",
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
