"use server"
// TODO - Move the reads only used by pages and API routes to server/queries.ts (import "server-only")

import {
  sendExamReadyToPickUpEmail,
  sendExamReadyToPrintEmail,
} from "@/areas/crep/shared/mail"
import {
  type CrepExam,
  type CrepFileSpecs,
  type NewCrepFile,
} from "@/areas/crep/shared/types"
import {
  examBlockingPrintStatus,
  examNotAdminStatus,
  registeredStatus,
} from "@/areas/crep/shared/utils/exam-status"
import {
  pickFileSpecs,
  validateFilesSpecs,
} from "@/areas/crep/shared/utils/file-specs"
import { getPrintDurationMinutes } from "@/areas/crep/shared/utils/print-duration"
import { type Prisma } from "@/generated/prisma/client"
import { requirePermission, requireUser } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { getAcademicYearDateRange } from "@/lib/dates/academic-year"
import { prisma } from "@/lib/prisma"

const withFiles = {
  crep_file: { orderBy: { id: "asc" } },
} satisfies Prisma.crepInclude

type CrepWithFiles = Prisma.crepGetPayload<{ include: typeof withFiles }>

// Renames the `crep_file` relation to `files`, the name used by CrepExam
function toCrepExam({ crep_file: files, ...exam }: CrepWithFiles): CrepExam {
  return { ...exam, files } as CrepExam
}

// `contact` is a JSON string stored in a MEDIUMTEXT column: Prisma cannot filter on it
async function getCrepIdsByContactEmail(email: string): Promise<number[]> {
  const rows = await prisma.$queryRaw<{ id: number }[]>`
    SELECT id FROM crep WHERE JSON_UNQUOTE(JSON_EXTRACT(contact, '$.email')) = ${email}
  `
  return rows.map((row) => row.id)
}

async function insertFiles(
  tx: Prisma.TransactionClient,
  crepId: number,
  files: NewCrepFile[],
) {
  await tx.crep_file.createMany({
    data: files.map((file) => ({
      crep_id: crepId,
      file_name: file.file_name,
      ...pickFileSpecs(file),
    })),
  })
}

// Recomputes `crep.print_duration` from the copies of all the files of the exam, returns the new duration
async function refreshPrintDuration(
  tx: Prisma.TransactionClient,
  crepId: number,
): Promise<number> {
  const { _sum } = await tx.crep_file.aggregate({
    where: { crep_id: crepId },
    _sum: { exam_students: true },
  })
  const printDuration = getPrintDurationMinutes(_sum.exam_students ?? 0)
  await tx.crep.update({
    where: { id: crepId },
    data: { print_duration: printDuration },
  })
  return printDuration
}

export async function getAllCrepExams() {
  await requirePermission(Permission.CREP)
  const rows = await prisma.crep.findMany({ include: withFiles })
  return rows.map(toCrepExam)
}

export async function getAllCrepExamsForRepro(email: string) {
  await requirePermission(Permission.CREP)
  const ids = await getCrepIdsByContactEmail(email)
  const rows = await prisma.crep.findMany({
    where: { OR: [{ status: "toPrint" }, { id: { in: ids } }] },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function getOldestCrepExamDate(): Promise<Date | null> {
  await requirePermission(Permission.CREP)
  const result = await prisma.crep.aggregate({ _min: { exam_date: true } })
  return result._min.exam_date
}

export async function getCrepExamsByAcademicYear(
  academicYear: string,
): Promise<CrepExam[]> {
  await requirePermission(Permission.CREP)
  const range = getAcademicYearDateRange(academicYear)
  if (!range) return []

  const rows = await prisma.crep.findMany({
    where: { exam_date: { gte: range.start, lt: range.end } },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function getAllNonAdminExams() {
  await requirePermission(Permission.CREP)
  const allowedStatuses = [
    ...examNotAdminStatus.map((status) => status.value),
    "reserved",
  ]

  const rows = await prisma.crep.findMany({
    where: { status: { in: allowedStatuses } },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function updateExamDateById(id: string, startDate: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.crep.update({
    where: { id: Number(id) },
    // `startDate` is a wall-clock "YYYY-MM-DD HH:mm:ss", read as UTC like every DATETIME by Prisma
    data: { print_date: new Date(`${startDate.replace(" ", "T")}Z`) },
  })
}

export async function updateExamRemarkById(id: string, remark: string) {
  await requirePermission(Permission.CREP)
  await prisma.crep.update({
    where: { id: Number(id) },
    data: { remark },
  })
}

export async function updateExamReproRemarkById(
  id: string,
  reproRemark: string,
) {
  await requirePermission(Permission.CREP)
  await prisma.crep.update({
    where: { id: Number(id) },
    data: { repro_remark: reproRemark },
  })
}

export async function getAllExamsByStatus(
  status: Array<string>,
): Promise<CrepExam[]> {
  await requirePermission(Permission.CREP)
  const rows = await prisma.crep.findMany({
    where: { status: { in: status } },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function getAllExamsBetweenDates(
  beginDate: Date,
  endDate: Date,
): Promise<CrepExam[]> {
  await requireUser()
  const rows = await prisma.crep.findMany({
    where: { print_date: { gte: beginDate, lte: endDate } },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function addCrepFiles(
  crepId: number,
  files: NewCrepFile[],
): Promise<void> {
  await requireUser()
  const filesError = validateFilesSpecs(files)
  if (filesError) throw new Error(filesError)

  await prisma.$transaction(async (tx) => {
    await insertFiles(tx, crepId, files)
    await refreshPrintDuration(tx, crepId)
  })
}

// Only updates the print settings of the files, returns the printing duration of the exam
export async function updateCrepFileSpecs(
  crepId: number,
  files: (CrepFileSpecs & { id: number })[],
): Promise<number> {
  await requirePermission(Permission.CREP)
  const filesError = validateFilesSpecs(files)
  if (filesError) throw new Error(filesError)

  return prisma.$transaction(async (tx) => {
    const currentFiles = await tx.crep_file.findMany({
      where: { crep_id: crepId },
      select: { id: true, exam_students: true },
    })
    let copiesChanged = false

    for (const file of files) {
      const specs = pickFileSpecs(file)
      const currentFile = currentFiles.find(({ id }) => id === file.id)
      if (!currentFile) continue
      if (currentFile.exam_students !== specs.exam_students)
        copiesChanged = true

      await tx.crep_file.update({ where: { id: file.id }, data: specs })
    }

    // The duration is only recomputed if the copies changed, so that the frozen duration of the migrated exams is kept
    if (copiesChanged) return refreshPrintDuration(tx, crepId)

    const exam = await tx.crep.findUniqueOrThrow({
      where: { id: crepId },
      select: { print_duration: true },
    })
    return exam.print_duration
  })
}

export async function deleteCrepFile(
  crepId: number,
  fileId: number,
): Promise<void> {
  await requireUser()
  await prisma.$transaction(async (tx) => {
    await tx.crep_file.deleteMany({ where: { id: fileId, crep_id: crepId } })
    await refreshPrintDuration(tx, crepId)
  })
}

export async function getBlockingExamsForDate(
  date: string,
): Promise<CrepExam[]> {
  await requireUser()
  const dayStart = new Date(`${date}T00:00:00Z`)
  const nextDay = new Date(dayStart)
  nextDay.setUTCDate(nextDay.getUTCDate() + 1)

  const rows = await prisma.crep.findMany({
    where: {
      print_date: { gte: dayStart, lt: nextDay },
      status: { in: examBlockingPrintStatus },
    },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function deleteCrepExam(examId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.crep.delete({ where: { id: Number(examId) } })
}

export async function updateCrepBoxes(examId: string, boxes: string) {
  await requirePermission(Permission.CREP)
  await prisma.crep.update({
    where: { id: Number(examId) },
    data: { boxes: Number(boxes) },
  })
}

export async function updateCrepPriceUnit(examId: string, priceUnit: string) {
  await requirePermission(Permission.CREP)
  await prisma.crep.update({
    where: { id: Number(examId) },
    data: { price_unit: Number(priceUnit) },
  })
}

export async function updateCrepPriceTotal(examId: string, priceTotal: string) {
  await requirePermission(Permission.CREP)
  await prisma.crep.update({
    where: { id: Number(examId) },
    data: { price_total: Number(priceTotal) },
  })
}

export async function updateCrepExamFields(
  examId: string,
  fields: {
    desired_date: string
    exam_date: string
    financial_center: string
    authorized_persons: string
    order_number: string
  },
) {
  await requirePermission(Permission.CREP)
  await prisma.crep.update({
    where: { id: Number(examId) },
    data: {
      desired_date: new Date(fields.desired_date),
      exam_date: new Date(fields.exam_date),
      financial_center: fields.financial_center,
      authorized_persons: fields.authorized_persons,
      order_number: fields.order_number,
    },
  })
}

export async function getCrepExamsByContactEmail(
  email: string,
): Promise<CrepExam[]> {
  await requireUser()
  const ids = await getCrepIdsByContactEmail(email)
  const rows = await prisma.crep.findMany({
    where: { id: { in: ids } },
    orderBy: { desired_date: "desc" },
    include: withFiles,
  })
  return rows.map(toCrepExam)
}

export async function getCrepExamById(id: string): Promise<CrepExam | null> {
  await requireUser()
  const crepId = Number(id)
  if (!Number.isInteger(crepId)) return null
  const exam = await prisma.crep.findUnique({
    where: { id: crepId },
    include: withFiles,
  })
  return exam ? toCrepExam(exam) : null
}

// Saves the status, then sends the email of the change if any: the other fields of the exam must be saved first
export async function updateExamStatusById(
  id: string,
  status: string,
): Promise<{ emailFailed: boolean }> {
  await requirePermission(Permission.CREP)
  const previous = await prisma.crep.findUnique({
    where: { id: Number(id) },
    select: { status: true },
  })
  await prisma.crep.update({
    where: { id: Number(id) },
    data: { status },
  })

  const isReadyToPrint =
    status === "toPrint" &&
    previous !== null &&
    registeredStatus.includes(previous.status)
  const isReadyToPickUp = status === "finished" && previous?.status !== status
  if (!isReadyToPrint && !isReadyToPickUp) return { emailFailed: false }

  // The status is saved: from here a failure is only a warning
  let exam
  try {
    exam = await getCrepExamById(id)
  } catch (error) {
    console.error("[updateExamStatusById] Exam %s could not be read", id, error)
  }
  if (!exam) return { emailFailed: true }
  const result = isReadyToPrint
    ? await sendExamReadyToPrintEmail(exam)
    : await sendExamReadyToPickUpEmail(exam)
  return { emailFailed: result.status !== "sent" }
}
