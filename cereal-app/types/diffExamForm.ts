import { type BoExam } from "./boFile"

export type DiffExamFormInputs = {
  startingAbsenceDate: string
  endingAbsenceDate: string
  absenceFile: File[]
  diffExams: BoExam[]
  comment: string
}
