import { getAccommodationDisplay } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  getDeferredExamRegistrationLastDay,
  isDeferredExamRegistrationOpen,
} from "@/lib/dates/business-days"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { type DeferredSession } from "@/areas/deferred-exams/shared/types/deferred-session"
import {
  type DeferredSessionTracking,
  type RegistrationCounts,
  type RegistrationToTrack,
  type TeacherEmailSent,
  type TrackedRegistration,
} from "@/areas/deferred-exams/tracking/types"
import { type SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"

// Refused registrations are not shown
const VISIBLE_STATUSES: SacStatus[] = ["accepted", "not_treated", "on_hold"]

const SLOT_ORDER = { morning: 0, afternoon: 1 }

type StudentName = { first_name: string; last_name: string }

const byStudentName = (a: StudentName, b: StudentName) =>
  a.last_name.localeCompare(b.last_name) ||
  a.first_name.localeCompare(b.first_name)

function countRegistrations(
  registrations: TrackedRegistration[],
): RegistrationCounts {
  const accepted = registrations.filter(
    (r) => r.sac_status === "accepted",
  ).length
  return { accepted, notTreated: registrations.length - accepted }
}

function sumCounts(counts: RegistrationCounts[]): RegistrationCounts {
  return counts.reduce(
    (total, c) => ({
      accepted: total.accepted + c.accepted,
      notTreated: total.notTreated + c.notTreated,
    }),
    { accepted: 0, notTreated: 0 },
  )
}

// Puts each registration under every exam of the session with the same code
// (an exam can be planned several times: its students are shown each time)
// `ordinaryExamDates` gives the ordinary exam date of each exam code (from the BO file)
// `teacherEmails` gives the email sent to the teachers of each scheduled exam (by exam id)
// The accommodations of each registration are checked against the date of the
// day where it is shown (no date for the exams that are not in the session)
function track(
  { accommodationInput, ...registration }: RegistrationToTrack,
  deferredExamDate: string | null,
): TrackedRegistration {
  return {
    ...registration,
    accommodations: getAccommodationDisplay({
      ...accommodationInput,
      deferredExamDate,
    }),
  }
}

export function groupRegistrationsBySession(
  session: DeferredSession,
  registrations: RegistrationToTrack[],
  ordinaryExamDates: Map<string, string>,
  teacherEmails: Map<number, TeacherEmailSent>,
  now = new Date(),
): DeferredSessionTracking {
  const visible = registrations
    .filter((r) => VISIBLE_STATUSES.includes(r.sac_status))
    .sort(byStudentName)

  const registrationsByCode = new Map<string, RegistrationToTrack[]>()
  for (const registration of visible) {
    const list = registrationsByCode.get(registration.exam_code) ?? []
    list.push(registration)
    registrationsByCode.set(registration.exam_code, list)
  }

  const days = [...session.days]
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime())
    .map((day) => {
      const exams = [...day.exams]
        .sort(
          (a, b) =>
            SLOT_ORDER[a.slot] - SLOT_ORDER[b.slot] ||
            a.exam_code.localeCompare(b.exam_code),
        )
        .map((exam) => {
          const examRegistrations = (
            registrationsByCode.get(exam.exam_code) ?? []
          ).map((registration) =>
            track(registration, formatDateOnlyValue(day.date)),
          )
          const ordinaryExamDate = ordinaryExamDates.get(exam.exam_code)
          return {
            ...exam,
            registrations: examRegistrations,
            counts: countRegistrations(examRegistrations),
            isRegistrationOpen: ordinaryExamDate
              ? isDeferredExamRegistrationOpen(ordinaryExamDate, now)
              : null,
            registrationLastDay: ordinaryExamDate
              ? getDeferredExamRegistrationLastDay(ordinaryExamDate)
              : null,
            teacherEmail: teacherEmails.get(exam.id) ?? null,
          }
        })

      return {
        id: day.id,
        date: day.date,
        slots: day.slots,
        exams,
        counts: sumCounts(exams.map((exam) => exam.counts)),
      }
    })

  const plannedCodes = new Set(
    session.days.flatMap((day) => day.exams.map((exam) => exam.exam_code)),
  )
  const unmatched = visible
    .filter((r) => !plannedCodes.has(r.exam_code))
    .map((registration) => track(registration, null))
    .sort(
      (a, b) => a.exam_code.localeCompare(b.exam_code) || byStudentName(a, b),
    )

  return { id: session.id, name: session.name, days, unmatched }
}
