"use server"

import {
  type CrepChanges,
  crepChangesSchema,
} from "@/areas/crep/calendar/schemas"
import {
  sendExamReadyToPickUpEmail,
  sendExamReadyToPrintEmail,
} from "@/areas/crep/shared/mail"
import { registeredStatus } from "@/areas/crep/shared/utils/exam-status"
import {
  pickFileSpecs,
  validateFilesSpecs,
} from "@/areas/crep/shared/utils/file-specs"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"
import { type ActionResult } from "@/types/action-result"

import { getCrepExamById, refreshPrintDuration } from "../shared/actions"

import type { CrepFileSpecs } from "@/areas/crep/shared/types"

export async function deleteCrepExam(examId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.crep.delete({ where: { id: Number(examId) } })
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

// Saves the fields changed in the modal; the status and the files have their own actions (emails, print duration)
export async function updateCrep(
  crepId: string,
  changes: CrepChanges,
): Promise<ActionResult> {
  await requirePermission(Permission.CREP)
  const parsed = crepChangesSchema.safeParse(changes)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const { desired_date, exam_date, ...fields } = parsed.data
  await prisma.crep.update({
    where: { id: Number(crepId) },
    data: {
      ...fields,
      ...(desired_date !== undefined && {
        desired_date: new Date(desired_date),
      }),
      ...(exam_date !== undefined && { exam_date: new Date(exam_date) }),
    },
  })
  return { success: true }
}
