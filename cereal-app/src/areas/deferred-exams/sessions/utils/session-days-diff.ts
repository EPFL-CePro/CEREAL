import {
  type DeferredSessionDay,
  type DeferredSessionExam,
  type NewDeferredSession,
  type NewDeferredSessionExam,
} from "@/areas/deferred-exams/shared/types/deferred-session"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { type Teacher } from "@/lib/epfl/types"

type NewDay = NewDeferredSession["days"][number]

export type DayExamsDiff = {
  removedIds: number[]
  // Kept exams whose name or teachers have changed
  updated: { id: number; exam: NewDeferredSessionExam }[]
  added: NewDeferredSessionExam[]
}

export type SessionDaysDiff = {
  removedIds: number[]
  kept: { id: number; slots: NewDay["slots"]; exams: DayExamsDiff }[]
  added: NewDay[]
}

// Field by field: MySQL does not keep the order of the keys of a JSON column
const isSameTeacher = (a: Teacher, b: Teacher) =>
  a.firstname === b.firstname &&
  a.name === b.name &&
  a.sciper === b.sciper &&
  a.email === b.email

const isSameExam = (a: NewDeferredSessionExam, b: NewDeferredSessionExam) =>
  a.exam_name === b.exam_name &&
  a.teachers.length === b.teachers.length &&
  a.teachers.every((teacher, index) =>
    isSameTeacher(teacher, b.teachers[index]),
  )

function diffExams(
  current: DeferredSessionExam[],
  next: NewDeferredSessionExam[],
): DayExamsDiff {
  // Each current exam is matched once: the same exam can be planned twice
  const remaining = [...current]
  const updated: DayExamsDiff["updated"] = []
  const added: NewDeferredSessionExam[] = []

  for (const exam of next) {
    const index = remaining.findIndex(
      (e) => e.exam_code === exam.exam_code && e.slot === exam.slot,
    )
    if (index === -1) {
      added.push(exam)
      continue
    }
    const [match] = remaining.splice(index, 1)
    if (!isSameExam(match, exam)) updated.push({ id: match.id, exam })
  }

  return { removedIds: remaining.map((exam) => exam.id), updated, added }
}

/* What changes between the saved days of a session and the edited ones. The
days and exams still there keep their id, and so what is linked to it (e.g. the
email sent to the teachers).

A day is recognised by its date, an exam by its code and its slot in the day.
An exam moved to another day or slot is a new exam: the email already sent to
its teachers gives the wrong date, it must be possible to send it again. */
export function diffSessionDays(
  current: DeferredSessionDay[],
  next: NewDay[],
): SessionDaysDiff {
  const currentByDate = new Map(
    current.map((day) => [formatDateOnlyValue(day.date), day]),
  )
  const kept: SessionDaysDiff["kept"] = []
  const added: NewDay[] = []

  for (const day of next) {
    const date = formatDateOnlyValue(day.date)
    const match = currentByDate.get(date)
    if (!match) {
      added.push(day)
      continue
    }
    currentByDate.delete(date)
    kept.push({
      id: match.id,
      slots: day.slots,
      exams: diffExams(match.exams, day.exams),
    })
  }

  return {
    removedIds: [...currentByDate.values()].map((day) => day.id),
    kept,
    added,
  }
}
