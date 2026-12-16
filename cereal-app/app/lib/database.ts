"use server"
import { type Prisma } from "@/app/generated/prisma/client"
import {
  analyzeStudentDecisions,
  type CommissionDecisionAnalysis,
} from "@/app/lib/accommodations/commission-decision"
import { toSaeDecision } from "@/app/lib/accommodations/display"
import {
  requirePermission,
  requireUser,
} from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { groupRegistrationsBySession } from "@/app/lib/deferred-session/group-registrations"
import { getSessionScheduleError } from "@/app/lib/deferred-session/session-schedule"
import { getTeacherEmailsByExam } from "@/app/lib/deferred-session/teacher-email-queries"
import { type ExamChanges, examChangesSchema } from "@/app/lib/exams/schema"
import {
  getBOFileDecisionsBySciper,
  getBOFileOrdinaryExamDates,
} from "@/app/lib/files/deferred-exams-files"
import { prisma } from "@/app/lib/prisma"
import { type ActionResult } from "@/types/actionResult"
import { type Comment } from "@/types/comment"
import {
  type DeferredSession,
  type NewDeferredSession,
} from "@/types/deferredSession"
import { type DeferredSessionTracking } from "@/types/deferredSessionTracking"
import { type Exam } from "@/types/exam"
import { type ExamStatus } from "@/types/examStatus"
import { type ExamType } from "@/types/examType"
import { type Service } from "@/types/service"
import { type ServiceLevel } from "@/types/serviceLevel"
import { type Teacher } from "@/types/teacher"

import type { Absence } from "@/types/absence"

// No permission check on purpose: reference data used by the teachers form too (every logged-in user).
export async function getAllServices(): Promise<Service[]> {
  await requireUser()
  return (await prisma.service.findMany()) as Service[]
}

export async function insertService(
  service: Omit<Service, "id">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.service.create({
    data: { code: service.code, description: service.description },
  })
  return created.id
}

export async function deleteService(service: Service): Promise<void> {
  await requirePermission(Permission.ADMIN)
  await prisma.service.delete({ where: { id: service.id } })
}

export async function insertServiceLevel(
  serviceLevel: Omit<ServiceLevel, "id">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.service_level.create({
    data: { code: serviceLevel.code, name: serviceLevel.name },
  })
  return created.id
}

export async function deleteServiceLevel(
  serviceLevel: ServiceLevel,
): Promise<void> {
  await requirePermission(Permission.ADMIN)
  await prisma.service_level.delete({ where: { id: serviceLevel.id } })
}

export async function insertExamStatus(
  examStatus: Omit<ExamStatus, "id">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.exam_status.create({
    data: { code: examStatus.code, name: examStatus.name },
  })
  return created.id
}

export async function deleteExamStatus(examStatus: ExamStatus): Promise<void> {
  await requirePermission(Permission.ADMIN)
  await prisma.exam_status.delete({ where: { id: examStatus.id } })
}

// No permission check on purpose: reference data used by the teachers form too (every logged-in user).
export async function getAllExamTypes(): Promise<ExamType[]> {
  await requireUser()
  return (await prisma.exam_type.findMany()) as ExamType[]
}

export async function getAcademicYearsFromExams(): Promise<string[]> {
  await requirePermission(Permission.ADMIN)
  const rows = await prisma.exam.findMany({
    where: { NOT: [{ academic_year_id: null }, { academic_year_id: "" }] },
    select: { academic_year_id: true },
    distinct: ["academic_year_id"],
    orderBy: { academic_year_id: "asc" },
  })
  return rows.map((row) => row.academic_year_id as string)
}

export async function getExamCountsByAcademicYearAndService(
  semester: number | null,
): Promise<{ academicYearId: string; serviceId: number; count: number }[]> {
  await requirePermission(Permission.ADMIN)
  const rows = await prisma.exam.groupBy({
    by: ["academic_year_id", "service_id"],
    where: {
      NOT: [
        { academic_year_id: null },
        { academic_year_id: "" },
        { service_id: null },
      ],
      ...(semester !== null ? { exam_semester: String(semester) } : {}),
    },
    _count: { _all: true },
    orderBy: { academic_year_id: "asc" },
  })
  return rows.map((row) => ({
    academicYearId: row.academic_year_id as string,
    serviceId: row.service_id as number,
    count: row._count._all,
  }))
}

export async function getCopyAndPageCountsByAcademicYear(
  semester: number | null,
): Promise<{ academicYearId: string; copies: number; pages: number }[]> {
  await requirePermission(Permission.ADMIN)
  const rows = await prisma.$queryRaw<
    { academic_year_id: string; copies: unknown; pages: unknown }[]
  >`
        SELECT academic_year_id,
                COALESCE(SUM(nb_students), 0) AS copies,
                COALESCE(SUM(nb_students * nb_pages), 0) AS pages
        FROM exam
        WHERE academic_year_id IS NOT NULL AND academic_year_id <> ''
          AND (${semester} IS NULL OR exam_semester = ${semester})
        GROUP BY academic_year_id
        ORDER BY academic_year_id ASC
    `
  return rows.map((row) => ({
    academicYearId: row.academic_year_id,
    copies: Number(row.copies),
    pages: Number(row.pages),
  }))
}

// No permission check on purpose: reference data used by the teachers form (every logged-in user).
export async function getServiceById(serviceId: string): Promise<Service[]> {
  await requireUser()
  return (await prisma.service.findMany({
    where: { id: Number(serviceId) },
  })) as Service[]
}

export async function getAllExams(): Promise<Exam[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.exam.findMany()) as unknown as Exam[]
}

export async function getExamById(examId: string): Promise<Exam[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.exam.findMany({
    where: { id: Number(examId) },
  })) as unknown as Exam[]
}

export async function getExamsByAcademicYear(
  academicYear: string,
): Promise<Exam[]> {
  await requirePermission(Permission.ADMIN)
  const exams = await prisma.exam.findMany({
    where: { academic_year_id: academicYear },
    include: { _count: { select: { comments: true } } },
  })
  // Number of comments, for the badge of the comments icon
  return exams.map(({ _count, ...exam }) => ({
    ...exam,
    comments_count: _count.comments,
  })) as unknown as Exam[]
}

export async function getAllServiceLevels(): Promise<ServiceLevel[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.service_level.findMany()) as ServiceLevel[]
}

export async function getAllExamStatus(): Promise<ExamStatus[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.exam_status.findMany()) as ExamStatus[]
}

/* ----- UPDATES DB FROM EXAM TABLE ----- */
// Saves the fields changed in the exams table
export async function updateExam(
  examId: string,
  changes: ExamChanges,
): Promise<ActionResult> {
  await requirePermission(Permission.ADMIN)
  const parsed = examChangesSchema.safeParse(changes)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const { exam_date, ...fields } = parsed.data
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: {
      ...fields,
      ...(exam_date !== undefined && {
        exam_date: exam_date ? new Date(exam_date) : null,
      }),
    },
  })
  return { success: true }
}

export async function deleteExam(examId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.delete({ where: { id: Number(examId) } })
}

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

// Comments
export async function getAllCommentsForExam(
  examId: string,
): Promise<Comment[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.comments.findMany({
    where: { exam_id: Number(examId) },
    orderBy: { created_at: "desc" },
  })) as unknown as Comment[]
}

export async function insertComment(
  comment: Omit<Comment, "id" | "created_at">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.comments.create({
    data: {
      exam_id: comment.exam_id,
      content: comment.content,
      registered_by: comment.registered_by,
    },
  })
  return created.id
}

export async function deleteComment(comment: Comment): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const result = await prisma.comments.deleteMany({ where: { id: comment.id } })
  return result.count
}

export async function updateComment(
  comment: Pick<Comment, "id" | "content">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const result = await prisma.comments.updateMany({
    where: { id: comment.id },
    data: { content: comment.content },
  })
  return result.count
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
        days: { create: toDaysCreate(deferredSession) },
      },
      include: deferredSessionInclude,
    })
  })
  return toDeferredSession(created)
}

// Days and exams are replaced: delete them (exams cascade) and recreate them, in one transaction
export async function updateDeferredSession(
  id: number,
  deferredSession: NewDeferredSession,
): Promise<DeferredSession> {
  await requirePermission(Permission.ADMIN)
  assertValidSessionSchedule(deferredSession)
  const updated = await prisma.$transaction(async (tx) => {
    if (deferredSession.is_active) await deactivateDeferredSessions(tx)
    return tx.deferred_session.update({
      where: { id },
      data: {
        name: deferredSession.name,
        is_active: deferredSession.is_active,
        days: { deleteMany: {}, create: toDaysCreate(deferredSession) },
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

function toDaysCreate(deferredSession: NewDeferredSession) {
  return deferredSession.days.map((day) => ({
    date: day.date,
    slots: {
      create: day.slots.map((slot) => ({
        slot: slot.slot,
        start_time: slot.start_time,
        end_time: slot.end_time,
        extra_time_placement: slot.extra_time_placement,
      })),
    },
    exams: {
      create: day.exams.map((exam) => ({
        exam_code: exam.exam_code,
        exam_name: exam.exam_name,
        teachers: exam.teachers,
        slot: exam.slot,
      })),
    },
  }))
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
