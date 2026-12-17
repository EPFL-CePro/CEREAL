"use server"

import { sendAbsenceConfirmationEmail } from "@/areas/deferred-exams/registration/mail"
import { absenceSubmissionSchema } from "@/areas/deferred-exams/registration/schemas"
import { hasTabletRightAtRegistration } from "@/areas/deferred-exams/shared/server/student-accommodations"
import { requireUser } from "@/lib/auth/require-permission"
import { isDeferredExamRegistrationOpen } from "@/lib/dates/business-days"
import { prisma } from "@/lib/prisma"
import { type ActionResult } from "@/types/action-result"

// Saves the absence and its deferred exams together, then sends the confirmation email
export async function submitAbsence(input: unknown): Promise<ActionResult> {
  const user = await requireUser()
  if (!user.sciper) {
    return { success: false, error: "Your SCIPER could not be found." }
  }

  const parsed = absenceSubmissionSchema.safeParse(input)
  if (!parsed.success) {
    return { success: false, error: "Please check the form for errors." }
  }
  const data = parsed.data

  // Checked before saving anything: the absence is saved with all its exams or not at all
  const closedExams = data.exams.filter(
    (exam) => !isDeferredExamRegistrationOpen(exam.examDate),
  )
  if (closedExams.length > 0) {
    const codes = closedExams.map((exam) => exam.examCode).join(", ")
    return {
      success: false,
      error: `Registration is closed for: ${codes}. Nothing has been submitted.`,
    }
  }

  // The tablet answer is required when the BO file gives the tablet right, and ignored otherwise
  const hasTabletRight = await hasTabletRightAtRegistration(Number(user.sciper))
  if (
    hasTabletRight &&
    data.exams.some((exam) => typeof exam.tabletRequested !== "boolean")
  ) {
    return {
      success: false,
      error: "Please tell for each deferred exam if you need a tablet.",
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      const absence = await tx.exam_student_absence.create({
        data: {
          sciper: Number(user.sciper),
          first_name: user.first_name || "",
          last_name: user.last_name || "",
          certificate_date_from: data.dateFrom,
          certificate_date_to: data.dateTo,
          certificate_file_name: data.certificateFileName,
          comment: data.comment,
        },
      })
      await tx.deferred_exam_registration.createMany({
        data: data.exams.map((exam) => ({
          exam_student_absence_id: absence.id,
          exam_code: exam.examCode,
          exam_name: exam.examName,
          exam_date: exam.examDate,
          exam_start_time: exam.startTime,
          exam_end_time: exam.endTime,
          isa_has_grade: false,
          tablet_requested: hasTabletRight ? exam.tabletRequested : null,
        })),
      })
    })
  } catch (err) {
    console.error("[submitAbsence] Absence could not be saved", err)
    return {
      success: false,
      error:
        "An error occurred while submitting your absence. Please try again.",
    }
  }

  // The absence is saved: from here a failure is only a warning
  const emailWarning = {
    success: true,
    warning:
      "Your absence has been submitted, but the confirmation email could not be sent.",
  } as const
  if (!user.email) return emailWarning

  const result = await sendAbsenceConfirmationEmail({
    registrantEmail: user.email,
    dateFrom: data.dateFrom,
    dateTo: data.dateTo,
    exams: data.exams,
    remark: data.comment,
  })
  return result.status === "sent" ? { success: true } : emailWarning
}
