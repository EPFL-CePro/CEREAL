import type { DeferredSessionExam } from "./deferredSession"
import type { SacStatus } from "./sacStatus"
import type {
  AccommodationDisplay,
  AccommodationDisplayInput,
} from "@/app/lib/accommodations/display"

// A deferred exam registration with the student who made it
export type TrackedRegistration = {
  id: number
  exam_code: string
  exam_name: string
  exam_date: Date // Date of the ordinary exam the student missed
  sac_status: SacStatus
  sciper: number
  first_name: string
  last_name: string
  // For the date of the deferred exam under which the registration is shown
  accommodations: AccommodationDisplay
}

/* A registration before it is put under the exams of the session: its
accommodations need the date of the deferred exam, known only then. */
export type RegistrationToTrack = Omit<
  TrackedRegistration,
  "accommodations"
> & {
  accommodationInput: Omit<AccommodationDisplayInput, "deferredExamDate">
}

// "on_hold" registrations are counted with the "not_treated" ones
export type RegistrationCounts = {
  accepted: number
  notTreated: number
}

// The email sending the registered students to the teachers of an exam
export type TeacherEmailSent = {
  sentAt: Date
  recipients: string[] // "to" recipients (the teachers)
}

export type TrackedExam = DeferredSessionExam & {
  registrations: TrackedRegistration[]
  counts: RegistrationCounts
  // null when the exam is not in the BO file: its ordinary date is unknown
  isRegistrationOpen: boolean | null
  // Last day (YYYY-MM-DD) of the registrations, closed at midnight in Zurich
  // time. null when the ordinary exam date is unknown
  registrationLastDay: string | null
  // null while the email has not been sent to the teachers
  teacherEmail: TeacherEmailSent | null
}

export type TrackedDay = {
  id: number
  date: Date
  exams: TrackedExam[]
  counts: RegistrationCounts
}

export type DeferredSessionTracking = {
  id: number
  name: string
  days: TrackedDay[]
  // Registrations to an exam that is not planned in the session
  unmatched: TrackedRegistration[]
}
