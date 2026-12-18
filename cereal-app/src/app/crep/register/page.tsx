import RegisterForm from "@/areas/crep/register/components/RegisterForm"
import { auth } from "@/auth"

export const metadata = {
  title: "CREP - New print request",
}

export default async function Page() {
  const session = await auth()
  if (!session?.user) return
  return (
    <main>
      <RegisterForm user={session.user} />
    </main>
  )
}
