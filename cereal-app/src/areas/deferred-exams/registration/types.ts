// TODO - Rename DiffExamFormInputs to DeferredExamFormInputs

import { type BoExam } from "@/areas/deferred-exams/shared/types/bo-file"

export type DiffExamFormInputs = {
  startingAbsenceDate: string
  endingAbsenceDate: string
  absenceFile: File[]
  diffExams: BoExam[]
  comment: string
}
