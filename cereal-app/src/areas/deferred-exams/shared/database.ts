"use server"
// TODO - Split by feature: absences → absences/actions.ts, session CRUD → sessions/actions.ts, getActiveDeferredSessionTracking → tracking/server/queries.ts
// TODO - Reads only used by pages and API routes must leave this "use server" file for server-only files (import "server-only")
// TODO - shared/ must not import a feature: the imports of tracking/ and sessions/ go away with the split
import { diffSessionDays } from "@/areas/deferred-exams/sessions/utils/session-days-diff"
import { getSessionScheduleError } from "@/areas/deferred-exams/sessions/utils/session-schedule"
import {
  getBOFileDecisionsBySciper,
  getBOFileOrdinaryExamDates,
} from "@/areas/deferred-exams/shared/server/files"
import {
  type DeferredSession,
  type DeferredSessionDay,
  type NewDeferredSession,
  type NewDeferredSessionExam,
} from "@/areas/deferred-exams/shared/types/deferred-session"
import { toSaeDecision } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  analyzeStudentDecisions,
  type CommissionDecisionAnalysis,
} from "@/areas/deferred-exams/shared/utils/commission-decision"
import { getTeacherEmailsByExam } from "@/areas/deferred-exams/tracking/server/queries"
import { type DeferredSessionTracking } from "@/areas/deferred-exams/tracking/types"
import { groupRegistrationsBySession } from "@/areas/deferred-exams/tracking/utils/group-registrations"
import { type Prisma } from "@/generated/prisma/client"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { type Teacher } from "@/lib/epfl/types"
import { prisma } from "@/lib/prisma"

import type { Absence } from "@/areas/deferred-exams/absences/types/absence"

/* Decision of the SAE on the accommodations. Its DECIMAL columns cannot be
sent to the browser as they are, and neither the SAC nor the student see it:
it is read only to compute the accommodations (see toSaeDecision). */
const SAE_DECISION_COLUMNS = {
  sae_extra_time_percent: true,
  sae_breaks_cap_percent: true,
  sae_reviewed_at: true,
  sae_reviewed_by: true,
} as const

export async function getAllAbsences(): Promise<Absence[]> {
  await requirePermission(Permission.SAC, Permission.SAE)
  const rows = await prisma.exam_student_absence.findMany({
    omit: SAE_DECISION_COLUMNS,
    include: { deferred_exam_registration: true },
  })
  return rows.map(
    ({
      deferred_exam_registration: deferredExamRegistrations,
      ...absence
    }) => ({
      ...absence,
      deferred_exam_registrations: deferredExamRegistrations,
    }),
  ) as unknown as Absence[]
}

export async function getAbsenceCertificateFileNameById(
  id: string,
): Promise<string | null> {
  await requirePermission(Permission.SAC)
  const absenceId = Number(id)
  if (!Number.isInteger(absenceId)) return null
  const absence = await prisma.exam_student_absence.findUnique({
    where: { id: absenceId },
    select: { certificate_file_name: true },
  })
  return absence?.certificate_file_name ?? null
}

// SAC functions
export async function updateAbsenceComment(absenceId: string, value: string) {
  await requirePermission(Permission.SAC)
  await prisma.exam_student_absence.update({
    where: { id: Number(absenceId) },
    data: { comment: value },
  })
}

export async function updateRegistrationSacRemark(
  absenceId: string,
  value: string,
) {
  await requirePermission(Permission.SAC)
  await prisma.deferred_exam_registration.update({
    where: { id: Number(absenceId) },
    data: { sac_remark: value },
  })
}

export async function updateRegistrationIsaHasGrade(
  absenceId: string,
  value: boolean,
) {
  await requirePermission(Permission.SAC)
  await prisma.deferred_exam_registration.update({
    where: { id: Number(absenceId) },
    data: { isa_has_grade: value },
  })
}

// Deferred exams management
const deferredSessionInclude = {
  days: {
    orderBy: { date: "asc" },
    include: { exams: true, slots: { orderBy: { slot: "asc" } } },
  },
} satisfies Prisma.deferred_sessionInclude

type DeferredSessionRow = Prisma.deferred_sessionGetPayload<{
  include: typeof deferredSessionInclude
}>

// Prisma types the JSON column `teachers` as JsonValue
function toDeferredSession(row: DeferredSessionRow): DeferredSession {
  return {
    ...row,
    days: row.days.map((day) => ({
      ...day,
      slots: day.slots.map((slot) => ({
        slot: slot.slot,
        start_time: slot.start_time,
        end_time: slot.end_time,
        extra_time_placement: slot.extra_time_placement,
      })),
      exams: day.exams.map((exam) => ({
        ...exam,
        teachers: exam.teachers as unknown as Teacher[],
      })),
    })),
  }
}

export async function getAllDeferredSessions(): Promise<DeferredSession[]> {
  await requirePermission(Permission.ADMIN)
  const sessions = await prisma.deferred_session.findMany({
    include: deferredSessionInclude,
  })
  return sessions.map(toDeferredSession)
}

export async function insertDeferredSession(
  deferredSession: NewDeferredSession,
): Promise<DeferredSession> {
  await requirePermission(Permission.ADMIN)
  assertValidSessionSchedule(deferredSession)
  const created = await prisma.$transaction(async (tx) => {
    if (deferredSession.is_active) await deactivateDeferredSessions(tx)
    return tx.deferred_session.create({
      data: {
        name: deferredSession.name,
        is_active: deferredSession.is_active,
        days: { create: toDaysCreate(deferredSession.days) },
      },
      include: deferredSessionInclude,
    })
  })
  return toDeferredSession(created)
}

// Only what has changed is written: the days and exams still there keep their id,
// and so their links (e.g. the email sent to the teachers)
export async function updateDeferredSession(
  id: number,
  deferredSession: NewDeferredSession,
): Promise<DeferredSession> {
  await requirePermission(Permission.ADMIN)
  assertValidSessionSchedule(deferredSession)
  const updated = await prisma.$transaction(async (tx) => {
    const current = await tx.deferred_session.findUniqueOrThrow({
      where: { id },
      include: deferredSessionInclude,
    })
    if (deferredSession.is_active) await deactivateDeferredSessions(tx)
    return tx.deferred_session.update({
      where: { id },
      data: {
        name: deferredSession.name,
        is_active: deferredSession.is_active,
        days: toDaysUpdate(toDeferredSession(current).days, deferredSession),
      },
      include: deferredSessionInclude,
    })
  })
  return toDeferredSession(updated)
}

// The form checks the hours too: an error here means the form was bypassed
function assertValidSessionSchedule(deferredSession: NewDeferredSession) {
  const error = getSessionScheduleError(deferredSession.days)
  if (error) throw new Error(error)
}

// Only one session can be active at a time
function deactivateDeferredSessions(tx: Prisma.TransactionClient) {
  return tx.deferred_session.updateMany({
    where: { is_active: true },
    data: { is_active: false },
  })
}

function toDaysCreate(days: NewDeferredSession["days"]) {
  return days.map((day) => ({
    date: day.date,
    slots: { create: toSlotsCreate(day.slots) },
    exams: { create: day.exams.map(toExamData) },
  }))
}

function toDaysUpdate(
  currentDays: DeferredSessionDay[],
  deferredSession: NewDeferredSession,
) {
  const { removedIds, kept, added } = diffSessionDays(
    currentDays,
    deferredSession.days,
  )
  return {
    deleteMany: { id: { in: removedIds } },
    update: kept.map(({ id, slots, exams }) => ({
      where: { id },
      data: {
        // Nothing is linked to the slots: they are replaced
        slots: { deleteMany: {}, create: toSlotsCreate(slots) },
        exams: {
          deleteMany: { id: { in: exams.removedIds } },
          update: exams.updated.map(({ id: examId, exam }) => ({
            where: { id: examId },
            data: toExamData(exam),
          })),
          create: exams.added.map(toExamData),
        },
      },
    })),
    create: toDaysCreate(added),
  }
}

// Only the known columns: the input comes from the browser
function toSlotsCreate(slots: DeferredSessionDay["slots"]) {
  return slots.map((slot) => ({
    slot: slot.slot,
    start_time: slot.start_time,
    end_time: slot.end_time,
    extra_time_placement: slot.extra_time_placement,
  }))
}

function toExamData(exam: NewDeferredSessionExam) {
  return {
    exam_code: exam.exam_code,
    exam_name: exam.exam_name,
    teachers: exam.teachers,
    slot: exam.slot,
  }
}

export async function deleteDeferredSession(
  deferredSession: DeferredSession,
): Promise<boolean> {
  await requirePermission(Permission.ADMIN)
  await prisma.deferred_session.delete({
    where: { id: deferredSession.id },
  })

  return true
}

// Days, exams and registrations of the active session (null if no session is active)
export async function getActiveDeferredSessionTracking(): Promise<DeferredSessionTracking | null> {
  await requirePermission(Permission.ADMIN)
  const session = await prisma.deferred_session.findFirst({
    where: { is_active: true },
    include: deferredSessionInclude,
  })
  if (!session) return null

  // Registrations are emptied after each session: all of them belong to the active one
  const rows = await prisma.deferred_exam_registration.findMany({
    select: {
      id: true,
      exam_code: true,
      exam_name: true,
      exam_date: true,
      exam_start_time: true,
      exam_end_time: true,
      sac_status: true,
      tablet_requested: true,
      exam_student_absence: {
        select: {
          sciper: true,
          first_name: true,
          last_name: true,
          ...SAE_DECISION_COLUMNS,
        },
      },
    },
  })

  /* Accommodations: the decisions of the BO file are read once for every
  student. Without a readable BO file they are all "to review". */
  const decisionsBySciper = await getBOFileDecisionsBySciper().catch(
    (error: unknown) => {
      console.error(error)
      return null
    },
  )
  const analysisBySciper = new Map<number, CommissionDecisionAnalysis>()
  const getAnalysis = (sciper: number) => {
    if (decisionsBySciper === null) return null
    const known = analysisBySciper.get(sciper)
    if (known) return known
    const analysis = analyzeStudentDecisions(
      decisionsBySciper.get(String(sciper)) ?? [],
    )
    analysisBySciper.set(sciper, analysis)
    return analysis
  }

  const registrations = rows.map(
    ({
      exam_student_absence: absence,
      tablet_requested: tabletRequested,
      ...registration
    }) => ({
      ...registration,
      sciper: absence.sciper,
      first_name: absence.first_name,
      last_name: absence.last_name,
      accommodationInput: {
        analysis: getAnalysis(absence.sciper),
        saeDecision: toSaeDecision(absence),
        tabletRequested,
      },
    }),
  )

  // Without a readable BO file, the page still works: deadlines are shown as unknown
  const ordinaryExamDates = await getBOFileOrdinaryExamDates().catch(
    (error: unknown) => {
      console.error(error)
      return new Map<string, string>()
    },
  )

  const examIds = session.days.flatMap((day) => day.exams.map((e) => e.id))
  const teacherEmails = await getTeacherEmailsByExam(examIds)

  return groupRegistrationsBySession(
    toDeferredSession(session),
    registrations,
    ordinaryExamDates,
    teacherEmails,
  )
}
