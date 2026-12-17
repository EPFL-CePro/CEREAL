// TODO - Merge the files of shared/types/ into shared/types.ts

import { type Teacher } from "@/lib/epfl/types"

export type DeferredExamSlot = "morning" | "afternoon"

// "before": the students with extra time start earlier, everybody ends together
// "after": everybody starts together, the students with extra time end later
export type ExtraTimePlacement = "before" | "after"

// Hours of the morning or of the afternoon of a day ("HH:MM")
export type DeferredSessionDaySlot = {
  slot: DeferredExamSlot
  start_time: string // The first student starts
  end_time: string // Nobody should end later
  extra_time_placement: ExtraTimePlacement
}

export type DeferredSession = {
  id: number
  name: string
  is_active: boolean
  created_at: Date
  days: DeferredSessionDay[]
}

export type DeferredSessionDay = {
  id: number
  session_id: number
  date: Date
  slots: DeferredSessionDaySlot[]
  exams: DeferredSessionExam[]
}

export type DeferredSessionExam = {
  id: number
  day_id: number
  session_id: number
  exam_code: string
  exam_name: string
  teachers: Teacher[]
  slot: DeferredExamSlot
}

export type NewDeferredSessionDay = Omit<DeferredSessionDay, "id" | "exams">

// day_id and session_id don't exist yet when the session is created
export type NewDeferredSessionExam = Omit<
  DeferredSessionExam,
  "id" | "day_id" | "session_id"
>

// session_id doesn't exist yet when the session is created
export type NewDeferredSession = Omit<
  DeferredSession,
  "id" | "created_at" | "days"
> & {
  days: (Omit<NewDeferredSessionDay, "session_id"> & {
    exams: NewDeferredSessionExam[]
  })[]
}
