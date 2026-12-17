// TODO - Merge the files of absences/types/ into absences/types.ts, and rename DiffExam to DeferredExam

import type { SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"

export type DiffExam = {
  id: string
  exam_student_absence_id: number
  exam_code: string
  exam_name: string
  exam_date: Date
  exam_start_time: string | null
  exam_end_time: string | null
  isa_has_grade: boolean
  tablet_requested: boolean | null
  sac_status: SacStatus
  sac_remark: string
}
