import RegisterForm from "@/areas/exams/registration/components/ExamRegistrationForm"
import { auth } from "@/auth"

export const metadata = {
  title: "Exams - Exam registration",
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
