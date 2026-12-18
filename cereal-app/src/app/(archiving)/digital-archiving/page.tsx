import DigitalForm from "@/areas/archiving/digital-archiving/components/DigitalArchivingForm"
import { auth } from "@/auth"

export const metadata = {
  title: "Archiving - Digital archiving",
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
