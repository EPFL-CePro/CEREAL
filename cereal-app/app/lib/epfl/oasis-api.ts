"use server"
import { getCurrentAcademicYear } from "@/app/lib/dates/academic-year"
import { fetchPersonBySciper } from "@/app/lib/epfl/epfl-api"
import { logger } from "@/app/lib/logger"
import { type CourseSelectOption } from "@/types/selectOption"
import { type Teacher } from "@/types/teacher"

const log = logger.child({ module: "oasis-api" })

function getOasisBaseUrl(): string {
  if (process.env.OASIS_BASE_URL) {
    return process.env.OASIS_BASE_URL
  }

  return process.env.NODE_ENV === "development"
    ? "https://oasis-t.epfl.ch:8484"
    : "https://oasis.epfl.ch:8484"
}

interface OasisTeacherCourse {
  coursNomFr: string
  coursCode?: string
  enseignantPrenom: string
  enseignantNom: string
  enseignantSciper?: string
  enseignantRole?: string
  coursSeanceCode?: string
}

// "2026-2027", also blocks other Oasis paths in the URL
const ACADEMIC_YEAR_REGEX = /^\d{4}-\d{4}$/

// One row per teacher-course relation, teaching roles only. Not cached unless revalidate (seconds) is given
async function fetchOasisTeacherCourses(
  academicYear: string,
  revalidate?: number,
): Promise<OasisTeacherCourse[]> {
  if (!ACADEMIC_YEAR_REGEX.test(academicYear)) {
    throw new Error("Invalid academic year")
  }
  const url = `${getOasisBaseUrl()}/enseignant-cours/${academicYear}?type=Enseignement`
  const headers = new Headers()
  const bearerToken = process.env.OASIS_BEARER
  if (bearerToken) {
    headers.set("Authorization", `Bearer ${bearerToken}`)
  }

  const res = await fetch(url, {
    method: "GET",
    headers,
    ...(revalidate && { next: { revalidate } }),
  }).catch((err: unknown) => {
    log.error({ err, url }, "Oasis API unreachable")
    throw err
  })

  if (!res.ok) {
    log.warn({ url, status: res.status }, "Oasis API error")
    return []
  }
  const rows = (await res.json()) as OasisTeacherCourse[]
  return rows.filter(
    (row) => !row.enseignantRole || row.enseignantRole === "Enseignement",
  )
}

function addTeacherOnce(teachers: Teacher[], row: OasisTeacherCourse) {
  const alreadyListed = teachers.some((t) =>
    row.enseignantSciper
      ? t.sciper === row.enseignantSciper
      : t.firstname === row.enseignantPrenom && t.name === row.enseignantNom,
  )
  if (!alreadyListed) {
    teachers.push({
      firstname: row.enseignantPrenom,
      name: row.enseignantNom,
      sciper: row.enseignantSciper,
    })
  }
}

export async function fetchCourses(
  academicYear?: string,
): Promise<CourseSelectOption[]> {
  const currentYear = academicYear ?? getCurrentAcademicYear()
  const courses = await fetchOasisTeacherCourses(currentYear)

  // const filteredCourses = courses.filter(cours => cours.coursSeanceCode == 'LIP_COURS');

  // Group rows by course so that a course taught by several teachers only appears once in the select.
  interface GroupedCourse {
    code: string
    title: string
    teachers: Teacher[]
  }
  const grouped = new Map<string, GroupedCourse>()
  for (const c of courses) {
    const key = `${c.coursCode ?? ""}|${c.coursNomFr}`
    let course = grouped.get(key)
    if (!course) {
      course = {
        code: c.coursCode ? c.coursCode : "Unspecified Code",
        title: c.coursNomFr,
        teachers: [],
      }
      grouped.set(key, course)
    }
    addTeacherOnce(course.teachers, c)
  }

  return Array.from(grouped.entries()).map(([key, course]) => ({
    value: key,
    label: `${course.code} - ${course.title} (${course.teachers.map((t) => `${t.firstname} ${t.name}`).join(", ")})`,
    exam: {
      code: course.code,
      title: course.title,
      teachers: course.teachers,
    },
  }))
}

// Fetch all courses, group teachers for each course
export async function fetchTeachersByCourseCode(
  academicYear: string,
  revalidate?: number,
): Promise<Record<string, Teacher[]>> {
  const rows = await fetchOasisTeacherCourses(academicYear, revalidate)

  const teachersByCourse: Record<string, Teacher[]> = {}
  for (const row of rows) {
    if (!row.coursCode) continue

    const teachers =
      teachersByCourse[row.coursCode] ?? (teachersByCourse[row.coursCode] = [])
    addTeacherOnce(teachers, row)
  }

  return teachersByCourse
}

// Emails of the teachers of a course (same course matching as the course select)
export async function fetchCourseTeacherEmails(
  courseCode: string,
  courseName: string,
  academicYear: string,
): Promise<string[]> {
  const courses = await fetchCourses(academicYear)
  const course = courses.find(
    (c) => c.exam.code === courseCode && c.exam.title === courseName,
  )
  const teachers = await Promise.all(
    (course?.exam.teachers ?? [])
      .filter((teacher) => teacher.sciper)
      .map((teacher) => fetchPersonBySciper(String(teacher.sciper))),
  )
  return teachers
    .map((teacher) => teacher.email)
    .filter((email): email is string => Boolean(email))
}
