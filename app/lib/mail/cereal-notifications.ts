"use server"

import {
  requirePermission,
  requireUser,
} from "@/app/lib/auth/require-permission"
import { Permission } from "@/app/lib/auth/route-access"
import { getAbsenceByUser } from "@/app/lib/database"
import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { fetchPersonBySciper } from "@/app/lib/epfl/epfl-api"
import { type EmailTemplateKey } from "@/app/lib/mail/email-templates"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"
import { prisma } from "@/app/lib/prisma"

function getAbsenceTreatedTemplateKey(
  isAbsenceAccepted: boolean,
  registrationsCount: number,
  acceptedRegistrationsCount: number,
): EmailTemplateKey {
  if (!isAbsenceAccepted) return "absence_refused"
  if (registrationsCount === 0) return "absence_accepted_no_deferred_exam"
  if (acceptedRegistrationsCount === 0) {
    return "absence_accepted_deferred_exams_refused"
  }
  return "absence_accepted_deferred_exams"
}

// Sent to the student once the SAC has treated the absence (and its deferred exam registrations).
// Throws if the email cannot be sent, so that the caller can warn the SAC. False if emails are disabled.
export async function sendEmailAbsenceTreated(
  absenceId: number,
): Promise<boolean> {
  await requirePermission(Permission.SAC)
  const absence = await prisma.exam_student_absence.findUnique({
    where: { id: absenceId },
    include: { deferred_exam_registration: { orderBy: { id: "asc" } } },
  })

  if (!absence) throw new Error("Absence not found")
  if (
    absence.sac_status === "not_treated" ||
    absence.sac_status === "on_hold"
  ) {
    throw new Error("Absence not treated yet")
  }

  const registrations = absence.deferred_exam_registration
  const acceptedExams = registrations.filter(
    (exam) => exam.sac_status === "accepted",
  )

  const templateKey = getAbsenceTreatedTemplateKey(
    absence.sac_status === "accepted",
    registrations.length,
    acceptedExams.length,
  )

  const student = await fetchPersonBySciper(String(absence.sciper))
  if (!student?.email) throw new Error("Student email not found")

  const sent = await sendTemplatedMail(templateKey, {
    "student.email": student.email,
    dateFrom: formatDateOnlyValue(absence.certificate_date_from),
    dateTo: formatDateOnlyValue(absence.certificate_date_to),
    accepted_exams: acceptedExams
      .map((exam) => `- ${exam.exam_code} - ${exam.exam_name}`)
      .join("\n"),
  })
  return sent !== null
}

export async function sendEmailAbsenceConfirmation(absenceId: number) {
  const user = await requireUser()
  const absence = await getAbsenceByUser(absenceId)

  if (!user.email || !absence) return

  await sendTemplatedMail("absence_confirmation", {
    dateFrom: formatDateOnlyValue(absence.certificate_date_from),
    dateTo: formatDateOnlyValue(absence.certificate_date_to),
    diff_exams:
      absence.deferred_exam_registration.length > 0
        ? absence.deferred_exam_registration
            .map((exam) => `${exam.exam_code} - ${exam.exam_name}`)
            .join(", ")
        : "None",
    "registrant.email": user.email,
    remark: absence.comment ?? "",
  })
}
