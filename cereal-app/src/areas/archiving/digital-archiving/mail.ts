import "server-only"

import {
  formatPapersManagement,
  type PapersManagement,
} from "@/areas/archiving/digital-archiving/utils/papers-management"
import { type MailResult, sendTemplatedMail } from "@/lib/mail/send-template"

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
