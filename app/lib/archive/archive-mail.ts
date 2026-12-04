import "server-only"

import {
  formatPapersManagement,
  type PapersManagement,
} from "@/app/lib/archive/archive-papers-management"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"

// Emails are always sent outside development, and in development only if MAIL_ENABLED=true
const isMailEnabled =
  process.env.NODE_ENV !== "development" || process.env.MAIL_ENABLED === "true"

export async function sendArchivingConfirmationEmail(archive: {
  registrantEmail: string
  courseName: string
  academicYear: string
  pdfsNumber: number
  papersManagement: PapersManagement
  nasPath: string
}) {
  if (!isMailEnabled) return

  await sendTemplatedMail("archiving_confirmation", {
    "registrant.email": archive.registrantEmail,
    courseName: archive.courseName,
    academicYear: archive.academicYear,
    pdfsNumber: archive.pdfsNumber,
    papersManagement: formatPapersManagement(archive.papersManagement),
    nasPath: archive.nasPath,
  })
}
