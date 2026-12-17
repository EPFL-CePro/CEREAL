"use server"

import {
  sendExamReadyToPickUpEmail,
  sendExamReadyToPrintEmail,
} from "@/features/crep/mail"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { getCrepExamById } from "@/lib/crep/database"
import { registeredStatus } from "@/lib/crep/exam-status"
import { prisma } from "@/lib/prisma"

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
