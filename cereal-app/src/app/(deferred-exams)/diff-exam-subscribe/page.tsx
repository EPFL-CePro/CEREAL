import DiffRegisterForm from "@/areas/deferred-exams/registration/components/DeferredExamForm"
import { auth } from "@/auth"

export const metadata = {
  title: "Deferred exams - Student registration",
}

export default async function Page() {
  const session = await auth()
  if (!session?.user) return
  return (
    <main>
      <DiffRegisterForm />
    </main>
  )
}
