import { redirect } from "next/navigation"

import {
  getAcademicYearsFromExams,
  getAllExamStatus,
  getAllExamTypes,
  getAllServiceLevels,
  getAllServices,
} from "@/areas/exams/shared/actions"
import { getExamsByAcademicYear } from "@/areas/exams/table/actions"
import ExamsTable from "@/areas/exams/table/components/ExamsTable"
import { enrichTeachersWithEmails } from "@/areas/exams/table/server/enrich-teachers"
import { auth } from "@/auth"
import { fetchCeproAdminsIT } from "@/lib/epfl/epfl-api"
import { fetchTeachersByCourseCode } from "@/lib/epfl/oasis-api"
import { type GroupUser, type Teacher } from "@/lib/epfl/types"

export const metadata = {
  title: "Exams table",
}

export default async function Page({
  params,
}: {
  params: Promise<{ academicYear?: string[] }>
}) {
  const session = await auth()
  if (!session?.user) return

  const { academicYear } = await params
  const selectedAcademicYear = academicYear?.[0]
  const allAcademicYears = await getAcademicYearsFromExams()
  const academicYearExists = allAcademicYears.some(
    (item) => item === selectedAcademicYear,
  )
  if (!selectedAcademicYear || !academicYearExists) {
    redirect(`/exams/${allAcademicYears[allAcademicYears.length - 1]}`)
  }

  const [
    exams,
    serviceLevels,
    services,
    examTypes,
    examStatus,
    ceproAdminsIT,
    teachersByCourse,
  ] = await Promise.all([
    getExamsByAcademicYear(selectedAcademicYear),
    getAllServiceLevels(),
    getAllServices(),
    getAllExamTypes(),
    getAllExamStatus(),
    // The table can still render even if the EPFL APIs are down
    fetchCeproAdminsIT().catch((error) => {
      console.error("Failed to fetch the CePro IT admins", error)
      return [] as GroupUser[]
    }),
    // Cached 8 hours
    fetchTeachersByCourseCode(selectedAcademicYear, 60 * 60 * 8).catch(
      (error) => {
        console.error("Failed to fetch teachers from Oasis", error)
        return {} as Record<string, Teacher[]>
      },
    ),
  ])

  // Cached 24 hours
  const teachersWithEmails = await enrichTeachersWithEmails(
    teachersByCourse,
    exams.map((exam) => exam.code),
    60 * 60 * 24,
  )

  return (
    <main>
      <ExamsTable
        // New year: new table, with its own exams
        key={selectedAcademicYear}
        academicYear={selectedAcademicYear}
        initialExams={exams}
        serviceLevels={serviceLevels}
        services={services}
        examTypes={examTypes}
        examStatus={examStatus}
        // Most recent year at the top of the select
        academicYears={allAcademicYears.toReversed()}
        ceproAdminsIT={ceproAdminsIT}
        teachersByCourse={teachersWithEmails}
      />
    </main>
  )
}
