import Calendar from "@/areas/crep/calendar/components/CrepCalendar"
import { CrepNavBar } from "@/areas/crep/calendar/components/CrepNavBar"
import { auth } from "@/auth"
import { Footer } from "@/components/layout/Footer"

export const metadata = {
  title: "CREP - Calendar",
}

export default async function Home() {
  const session = await auth()
  if (!session?.user) return
  return (
    <>
      <div className="font-sans grid grid-rows items-center justify-items-center px-6 sm:px-12 gap-8 pt-8 sm:pb-0">
        <div className="header w-full">
          <CrepNavBar user={session?.user} />
        </div>
        <div className="calendar w-full">
          <Calendar user={session?.user} />
        </div>
        <Footer />
      </div>
    </>
  )
}
