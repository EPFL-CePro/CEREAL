import RegisterForm from "@/app/components/crep/register/RegisterForm"
import { auth } from "@/auth"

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
