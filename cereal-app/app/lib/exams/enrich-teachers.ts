import "server-only"

import { fetchEmailsBySciper } from "@/app/lib/epfl/epfl-api"
import { type Teacher } from "@/types/teacher"

// Copy of teachersByCourse with the EPFL email of the teachers of the given courses (none if the EPFL API fails)
export async function enrichTeachersWithEmails(
  teachersByCourse: Record<string, Teacher[]>,
  courseCodes: string[],
  revalidate?: number,
): Promise<Record<string, Teacher[]>> {
  const scipers = [...new Set(courseCodes)].flatMap((code) =>
    (teachersByCourse[code] ?? []).flatMap((t) => (t.sciper ? [t.sciper] : [])),
  )

  const emailBySciper = await fetchEmailsBySciper(scipers, revalidate).catch(
    (error) => {
      console.error("Failed to fetch teacher emails", error)
      return {} as Record<string, string>
    },
  )

  return Object.fromEntries(
    Object.entries(teachersByCourse).map(([code, teachers]) => [
      code,
      teachers.map((teacher) => ({
        ...teacher,
        email: teacher.sciper ? emailBySciper[teacher.sciper] : undefined,
      })),
    ]),
  )
}
