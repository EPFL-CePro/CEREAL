import "server-only"

import {
  formatPapersManagement,
  type PapersManagement,
} from "@/app/lib/archive/archive-papers-management"
import { type MailResult } from "@/app/lib/mail/send-mail"
import { sendTemplatedMail } from "@/app/lib/mail/send-templated-mail"

export async function sendArchivingConfirmationEmail(archive: {
  registrantEmail: string
  courseName: string
  academicYear: string
  pdfsNumber: number
  papersManagement: PapersManagement
  nasPath: string
}): Promise<MailResult> {
  return sendTemplatedMail("archiving_confirmation", {
    "registrant.email": archive.registrantEmail,
    courseName: archive.courseName,
    academicYear: archive.academicYear,
    pdfsNumber: archive.pdfsNumber,
    papersManagement: formatPapersManagement(archive.papersManagement),
    nasPath: archive.nasPath,
  })
}
