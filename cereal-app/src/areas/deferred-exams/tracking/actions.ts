"use server"

import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { getActiveDeferredSessionTracking } from "@/areas/deferred-exams/shared/database"
import { sendTeacherListEmail } from "@/areas/deferred-exams/tracking/mail"
import { buildStudentsAttachment } from "@/areas/deferred-exams/tracking/utils/teacher-email-content"
import {
  TEACHER_EMAIL_BLOCK_MESSAGES,
  getTeacherEmailEligibility,
} from "@/areas/deferred-exams/tracking/utils/teacher-email-eligibility"
import { fetchMultiplePersonsBySciper } from "@/lib/epfl/epfl-api"
import { type Teacher } from "@/lib/epfl/types"
import { isMailEnabled } from "@/lib/mail/send-template"
import { type ActionResult } from "@/types/action-result"

// Email of each teacher, or the teachers whose email could not be found
async function fetchTeacherEmails(
  teachers: Teacher[],
): Promise<{ emails: string[]; missing: Teacher[] }> {
  const scipers = teachers.map((teacher) => String(teacher.sciper))
  const persons = await fetchMultiplePersonsBySciper(scipers.join(","))
  const emailBySciper = new Map(
    persons.map((person) => [String(person.id), person.email]),
  )

  const emails: string[] = []
  const missing: Teacher[] = []
  for (const teacher of teachers) {
    const email = emailBySciper.get(String(teacher.sciper))
    if (email) emails.push(email)
    else missing.push(teacher)
  }
  return { emails, missing }
}

const MAIL_DISABLED_ERROR =
  "Emails are disabled (MAIL_ENABLED): nothing has been sent."

/* Send the accepted students of a scheduled deferred exam to its teachers
(attached CSV file), then keep a trace of the email. Everything is checked
again here: the page may be outdated. The trace is only written once the email
is sent. */
export async function sendDeferredExamTeacherEmail(
  examId: number,
): Promise<ActionResult> {
  const admin = await requirePermission(Permission.ADMIN)

  if (!isMailEnabled()) {
    return { success: false, error: MAIL_DISABLED_ERROR }
  }

  const tracking = await getActiveDeferredSessionTracking()
  const day = tracking?.days.find((d) => d.exams.some((e) => e.id === examId))
  const exam = day?.exams.find((e) => e.id === examId)
  if (!day || !exam) {
    return {
      success: false,
      error: "This exam is not part of the active deferred session.",
    }
  }

  const eligibility = getTeacherEmailEligibility(
    exam,
    exam.teacherEmail !== null,
  )
  if (!eligibility.canSend) {
    return {
      success: false,
      error: TEACHER_EMAIL_BLOCK_MESSAGES[eligibility.reason],
    }
  }

  let teacherEmails: string[]
  try {
    const { emails, missing } = await fetchTeacherEmails(exam.teachers)
    if (missing.length > 0) {
      const names = missing.map((t) => `${t.firstname} ${t.name}`).join(", ")
      return {
        success: false,
        error: `No email found for: ${names}. Nothing has been sent.`,
      }
    }
    teacherEmails = emails
  } catch (err) {
    console.error(
      `[sendDeferredExamTeacherEmail] Teachers emails failed for exam ${examId}`,
      err,
    )
    return {
      success: false,
      error: "The teachers' emails could not be fetched. Please try again.",
    }
  }

  const attachment = buildStudentsAttachment(
    exam.exam_code,
    day.date,
    exam.registrations,
  )

  const result = await sendTeacherListEmail({
    examId: exam.id,
    examCode: exam.exam_code,
    examName: exam.exam_name,
    examDate: day.date,
    slot: exam.slot,
    teacherEmails,
    registrations: exam.registrations,
    attachment,
    sentBy: Number(admin.sciper),
  })
  if (result.status === "disabled") {
    return { success: false, error: MAIL_DISABLED_ERROR }
  }
  if (result.status === "failed") {
    return {
      success: false,
      error: "The email could not be sent. Please try again.",
    }
  }
  if (result.sentEmailId === null) {
    return {
      success: true,
      warning:
        "The email was sent, but its record could not be saved. Do not send it again.",
    }
  }

  return { success: true }
}
