import type { DiffExam } from "./diff-exam"
import type { SacStatus } from "./sac-status"

export type Absence = {
  id: string
  sciper: number
  first_name: string
  last_name: string
  certificate_date_from: Date
  certificate_date_to: Date
  certificate_file_name: string
  comment: string
  sac_status: SacStatus
  created_at: Date
  deferred_exam_registrations: DiffExam[]
}
