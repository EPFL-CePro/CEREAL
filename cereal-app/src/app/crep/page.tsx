import Calendar from "@/areas/crep/calendar/components/CrepCalendar"
import { CrepNavBar } from "@/areas/crep/calendar/components/CrepNavBar"
import {
  getAllCrepExams,
  getAllNonAdminExams,
} from "@/areas/crep/shared/actions"
import { auth } from "@/auth"

export const metadata = {
  title: "CREP - Calendar",
}

export default async function Home() {
  const session = await auth()
  if (!session?.user) return
  const crepExams = session.user.isAdmin
    ? await getAllCrepExams()
    : await getAllNonAdminExams()
  return (
    <>
      <div className="font-sans grid grid-rows items-center justify-items-center px-6 sm:px-12 gap-8 pt-8 sm:pb-0">
        <div className="header w-full">
          <CrepNavBar user={session?.user} />
        </div>
        <div className="calendar w-full">
          <Calendar user={session?.user} crepExams={crepExams} />
        </div>
      </div>
    </>
  )
}
