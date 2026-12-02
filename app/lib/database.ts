"use server"
import { type Prisma } from "@/app/generated/prisma/client"
import {
  requirePermission,
  requireUser,
} from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { isDeferredExamRegistrationOpen } from "@/app/lib/dates/business-days"
import { groupRegistrationsBySession } from "@/app/lib/deferred-session/group-registrations"
import { getTeacherEmailsByExam } from "@/app/lib/deferred-session/teacher-email-queries"
import { getBOFileOrdinaryExamDates } from "@/app/lib/files/deferred-exams-files"
import { EMAIL_TEMPLATES } from "@/app/lib/mail/email-templates"
import { prisma } from "@/app/lib/prisma"
import { type Comment } from "@/types/comment"
import {
  type DeferredSession,
  type NewDeferredSession,
} from "@/types/deferredSession"
import { type DeferredSessionTracking } from "@/types/deferredSessionTracking"
import { type EmailTemplate } from "@/types/emailTemplate"
import { type Exam } from "@/types/exam"
import { type ExamStatus } from "@/types/examStatus"
import { type ExamType } from "@/types/examType"
import { type Service } from "@/types/service"
import { type ServiceLevel } from "@/types/serviceLevel"
import { type Teacher } from "@/types/teacher"

import type { Absence, NewAbsence } from "@/types/absence"
import type { NewDiffExam } from "@/types/diffExam"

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
  return (await prisma.exam.findMany({
    where: { academic_year_id: academicYear },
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
export async function updateExamServiceLevel(
  examId: string,
  serviceLevelId: string,
) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { service_level_id: Number(serviceLevelId) },
  })
}

export async function updateExamService(examId: string, serviceId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { service_id: Number(serviceId) },
  })
}

export async function updateExamType(examId: string, examTypeId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { exam_type_id: Number(examTypeId) },
  })
}

export async function updateExamStatus(examId: string, examStatusId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { exam_status_id: Number(examStatusId) },
  })
}

export async function updateExamDate(examId: string, examDate: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { exam_date: examDate ? new Date(examDate) : null },
  })
}

export async function updateExamStudentsNumber(
  examId: string,
  nbStudents: string,
) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { nb_students: nbStudents === "" ? null : Number(nbStudents) },
  })
}

export async function updateExamPagesNumber(examId: string, nbPages: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { nb_pages: nbPages === "" ? null : Number(nbPages) },
  })
}

export async function updateExamRemark(examId: string, remark: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { remark },
  })
}

export async function updateExamResponsible(
  examId: string,
  responsibleId: number | null,
) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: { responsible_id: responsibleId },
  })
}

export async function deleteExam(examId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.delete({ where: { id: Number(examId) } })
}

// Reconcile the email_template table with the EMAIL_TEMPLATES registry, which is
// the source of truth:
//  - INSERT the templates that are actually missing (existing rows, including
//    admin customizations, are left untouched);
//  - DELETE the rows whose template_key is no longer in the registry (an email
//    removed from the code disappears from the DB and the admin UI).
// Adding/removing an email therefore only requires a registry change + call site,
// with no manual SQL in production. We insert only the missing rows (rather than
// INSERT IGNORE everything) so the common case writes nothing and does not burn
// AUTO_INCREMENT ids on every page load.
export async function syncEmailTemplates() {
  await requirePermission(Permission.ADMIN)
  const keys = Object.keys(EMAIL_TEMPLATES)

  const rows = await prisma.email_template.findMany({
    select: { template_key: true },
  })

  const existing = new Set(rows.map((row) => row.template_key))
  const toInsert = Object.entries(EMAIL_TEMPLATES)
    .filter(([key]) => !existing.has(key))
    .map(([key, def]) => ({
      template_key: key,
      section: def.section,
      name: def.name,
      subject: def.defaults.subject,
      body: def.defaults.body,
      recipients_to: def.defaults.to,
      recipients_cc: def.defaults.cc,
      reply_to: def.defaults.replyTo,
    }))

  if (toInsert.length > 0) {
    await prisma.email_template.createMany({ data: toInsert })
  }

  await prisma.email_template.deleteMany({
    where: { template_key: { notIn: keys } },
  })
}

export async function getAllEmailTemplates(): Promise<EmailTemplate[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.email_template.findMany({
    orderBy: { id: "asc" },
  })) as EmailTemplate[]
}

// No permission check on purpose: used to send the emails of the actions of any logged-in user.
export async function getEmailTemplate(
  templateKey: string,
): Promise<EmailTemplate | null> {
  await requireUser()
  return (await prisma.email_template.findUnique({
    where: { template_key: templateKey },
  })) as EmailTemplate | null
}

export async function updateEmailTemplate(template: EmailTemplate) {
  await requirePermission(Permission.ADMIN)
  await prisma.email_template.update({
    where: { template_key: template.template_key },
    data: {
      name: template.name,
      subject: template.subject,
      body: template.body,
      recipients_to: template.recipients_to,
      recipients_cc: template.recipients_cc,
      reply_to: template.reply_to,
    },
  })
}

// No permission check on purpose: used by the deferred exams form (every logged-in user).
export async function insertAbsence(absence: NewAbsence): Promise<number> {
  await requireUser()
  const created = await prisma.exam_student_absence.create({
    data: {
      sciper: absence.sciper,
      first_name: absence.first_name,
      last_name: absence.last_name,
      certificate_date_from: absence.certificate_date_from,
      certificate_date_to: absence.certificate_date_to,
      certificate_file_name: absence.certificate_file_name,
      comment: absence.comment,
    },
  })
  return created.id
}

// No permission check on purpose: used by the deferred exams form (every logged-in user).
export async function insertDiffExamSubscription(
  diffExam: NewDiffExam,
): Promise<number> {
  await requireUser()
  if (!isDeferredExamRegistrationOpen(diffExam.exam_date)) {
    throw new Error("Deferred exam registration is closed for this exam")
  }

  const created = await prisma.deferred_exam_registration.create({
    data: {
      exam_student_absence_id: diffExam.exam_student_absence_id,
      exam_code: diffExam.exam_code,
      exam_name: diffExam.exam_name,
      exam_date: diffExam.exam_date,
      exam_start_time: diffExam.exam_start_time,
      exam_end_time: diffExam.exam_end_time,
      isa_has_grade: diffExam.isa_has_grade,
    },
  })
  return created.id
}

export async function getAllAbsences(): Promise<Absence[]> {
  await requirePermission(Permission.SAC)
  const rows = await prisma.exam_student_absence.findMany({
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

// Only returns the absence if it belongs to the logged-in user
export async function getAbsenceByUser(absenceId: number) {
  await requireUser()
  const user = await requireUser()
  if (!Number.isInteger(absenceId) || !user.sciper) return null

  return await prisma.exam_student_absence.findFirst({
    where: { id: absenceId, sciper: Number(user.sciper) },
    include: { deferred_exam_registration: { orderBy: { id: "asc" } } },
  })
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
  days: { orderBy: { date: "asc" }, include: { exams: true } },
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
      sac_status: true,
      exam_student_absence: {
        select: { sciper: true, first_name: true, last_name: true },
      },
    },
  })
  const registrations = rows.map(
    ({ exam_student_absence: student, ...registration }) => ({
      ...registration,
      ...student,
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
