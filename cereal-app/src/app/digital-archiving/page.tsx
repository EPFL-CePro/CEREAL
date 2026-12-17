import { auth } from "@/auth"
import DigitalForm from "@/features/digital-archiving/components/DigitalArchivingForm"

export const metadata = {
  title: "Register your exam",
}

export default async function Page() {
  const session = await auth()
  if (!session?.user) return
  return (
    <main>
      <DigitalForm />
    </main>
  )
}
