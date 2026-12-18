import { redirect } from "next/navigation"

import { type Metadata } from "next"

import {
  getAcademicYearsFromExams,
  getAllServices,
} from "@/areas/exams/shared/actions"
import {
  getCopyAndPageCountsByAcademicYear,
  getExamCountsByAcademicYearAndService,
} from "@/areas/exams/stats/actions"
import ExamsByServiceChart, {
  type ExamsByServiceSeries,
} from "@/areas/exams/stats/components/ExamsByServiceChart"
import SemesterSelect from "@/areas/exams/stats/components/SemesterSelect"
import YearlyTotalChart from "@/areas/exams/stats/components/YearlyTotalChart"
import { auth } from "@/auth"

export const metadata: Metadata = {
  title: "Exams - Statistics",
}

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ academicYear?: string; semester?: number }>
}) {
  const session = await auth()
  if (!session?.user) return

  const { academicYear, semester } = await searchParams
  const [allAcademicYears, services, examCounts, copyAndPageCounts] =
    await Promise.all([
      getAcademicYearsFromExams(),
      getAllServices(),
      getExamCountsByAcademicYearAndService(semester ?? null),
      getCopyAndPageCountsByAcademicYear(semester ?? null),
    ])
  const latestAcademicYear = allAcademicYears[allAcademicYears.length - 1]
  const selectedAcademicYear = academicYear ?? latestAcademicYear

  if (latestAcademicYear && !allAcademicYears.includes(selectedAcademicYear)) {
    redirect(`/exams/stats?academicYear=${latestAcademicYear}`)
  }

  const countsByYearAndService = new Map(
    examCounts.map(({ academicYearId, serviceId, count }) => [
      `${academicYearId}|${serviceId}`,
      count,
    ]),
  )
  const examsByServiceSeries: ExamsByServiceSeries[] = services
    .sort((a, b) => a.id - b.id)
    .map((service) => ({
      serviceId: service.id,
      label: service.code,
      counts: allAcademicYears.map(
        (year) => countsByYearAndService.get(`${year}|${service.id}`) ?? 0,
      ),
    }))

  const copiesByYear = copyAndPageCounts.map(({ academicYearId, copies }) => ({
    academicYear: academicYearId,
    total: copies,
  }))
  const pagesByYear = copyAndPageCounts.map(({ academicYearId, pages }) => ({
    academicYear: academicYearId,
    total: pages,
  }))
  const getChartTitle = (baseTitle: string) => {
    return semester ? `${baseTitle} (Semester ${semester})` : baseTitle
  }
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-end">
        <SemesterSelect selectedSemester={semester} basePath="/exams/stats" />
      </div>
      <ExamsByServiceChart
        title={getChartTitle("Annual statistics")}
        academicYears={allAcademicYears}
        series={examsByServiceSeries}
      />
      <YearlyTotalChart
        title={getChartTitle("Copies by year")}
        description="Number of copies per academic year, one copy being one registered student of an exam."
        seriesLabel="Copies"
        totals={copiesByYear}
      />
      <YearlyTotalChart
        title={getChartTitle("Pages by year")}
        description="Number of pages per academic year, computed for each exam as the number of students multiplied by the number of pages per copy."
        seriesLabel="Pages"
        totals={pagesByYear}
      />
    </main>
  )
}
