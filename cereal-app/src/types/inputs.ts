import { type CourseSelectOption } from "@/lib/epfl/types"

import { type ExamType } from "./examType"

export type Inputs = {
  examDate: string
  desiredDate: string
  contact: string
  authorizedPersons: string
  course: CourseSelectOption | null
  remark?: string
  name: string
  financialCenter: string
  registeredBy?: string
  service: string
  examType: ExamType[]
  examSemester: string
}
