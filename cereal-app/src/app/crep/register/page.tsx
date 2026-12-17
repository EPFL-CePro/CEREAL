import { auth } from "@/auth"
import RegisterForm from "@/features/crep/components/register/RegisterForm"

export const metadata = {
  title: "CREP - Register",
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
