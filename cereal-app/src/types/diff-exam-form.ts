import { type BoExam } from "./bo-file"

export type DiffExamFormInputs = {
  startingAbsenceDate: string
  endingAbsenceDate: string
  absenceFile: File[]
  diffExams: BoExam[]
  comment: string
}
