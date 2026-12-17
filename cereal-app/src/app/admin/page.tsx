import AdminSettings from "@/areas/admin/settings/components/AdminSettings"
import { auth } from "@/auth"

export const metadata = {
  title: "CEREAL - Admin",
}

export default async function Page() {
  const session = await auth()
  if (!session?.user) return
  return <AdminSettings />
}
