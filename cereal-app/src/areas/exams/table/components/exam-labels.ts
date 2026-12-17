import { type LookupOption } from "@/areas/exams/table/components/LookupSelect"
import { type Teacher } from "@/lib/epfl/types"

// The options of each lookup column of the exams table
export type ExamLookups = Record<
  "serviceLevel" | "service" | "examType" | "examStatus" | "responsible",
  LookupOption[]
>

// Number(): the ids of the admins may be strings
export const labelOf = (options: LookupOption[], id: unknown) =>
  options.find((option) => option.id === Number(id))?.label

export const formatTeacherName = (teacher: Teacher) =>
  `${teacher.firstname} ${teacher.name}`

// Empty if the course has no teacher in Oasis
export const teacherNamesOf = (
  teachersByCourse: Record<string, Teacher[]>,
  courseCode: string,
) => (teachersByCourse[courseCode] ?? []).map(formatTeacherName)
