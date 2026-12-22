"use server"

import {
  previewConvocationEmail,
  sendConvocationEmail,
} from "@/areas/deferred-exams/mailing/mail"
import {
  convocationBatchSchema,
  type ConvocationToSend,
  mailingValuesSchema,
  type NewMailing,
  newMailingSchema,
} from "@/areas/deferred-exams/mailing/schemas"
import {
  getActiveMailing,
  getActiveSessionDay,
  getSentConvocations,
} from "@/areas/deferred-exams/mailing/server/queries"
import {
  type ConvocationResult,
  type MailingValues,
  type SentConvocation,
} from "@/areas/deferred-exams/mailing/types"
import { checkMailingRows } from "@/areas/deferred-exams/mailing/utils/check-rows"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { formatDateOnlyValue } from "@/lib/dates/date-time"
import { logger } from "@/lib/logger"
import { isMailEnabled } from "@/lib/mail/send-template"
import { type TemplateContent } from "@/lib/mail/templates"
import { prisma } from "@/lib/prisma"

const log = logger.child({ module: "deferred-mailing" })

type Failure = { success: false; error: string }

const UNKNOWN_DAY: Failure = {
  success: false,
  error: "This day is not part of the active deferred session.",
}
const MAIL_DISABLED: Failure = {
  success: false,
  error: "Emails are disabled (MAIL_ENABLED): nothing has been sent.",
}
const INVALID_DATA: Failure = {
  success: false,
  error: "The data of the convocations is not valid. Nothing has been sent.",
}

// Convocations already sent for the day, to check the rows of the file with them
export async function getSentConvocationsOfDay(
  dayId: number,
): Promise<{ success: true; sent: SentConvocation[] } | Failure> {
  await requirePermission(Permission.ADMIN)
  const day = await getActiveSessionDay(dayId)
  if (!day) return UNKNOWN_DAY
  return {
    success: true,
    sent: await getSentConvocations(day.session_id, day.date),
  }
}

// The email a student would receive, exactly as it would be sent
export async function previewConvocation(
  values: MailingValues,
): Promise<{ success: true; mail: TemplateContent } | Failure> {
  await requirePermission(Permission.ADMIN)
  const parsed = mailingValuesSchema.safeParse(values)
  if (!parsed.success) return INVALID_DATA
  try {
    return { success: true, mail: await previewConvocationEmail(parsed.data) }
  } catch (err) {
    log.error({ err }, "Convocation preview failed")
    return { success: false, error: "The preview could not be loaded." }
  }
}

// Creates the mailing its convocations are then sent with, batch after batch
export async function startMailing(
  input: NewMailing,
): Promise<{ success: true; mailingId: number } | Failure> {
  const admin = await requirePermission(Permission.ADMIN)
  const parsed = newMailingSchema.safeParse(input)
  if (!parsed.success) return INVALID_DATA
  if (!isMailEnabled()) return MAIL_DISABLED

  const { dayId, fileName, rowCount } = parsed.data
  const day = await getActiveSessionDay(dayId)
  if (!day) return UNKNOWN_DAY

  const { id } = await prisma.deferred_mailing.create({
    data: {
      session_id: day.session_id,
      exam_date: day.date,
      file_name: fileName,
      row_count: rowCount,
      created_by: Number(admin.sciper),
    },
    select: { id: true },
  })
  return { success: true, mailingId: id }
}

/* Sends a batch of convocations, one email after the other. Each row is checked
again just before its email, with what was sent in the meantime: the page may be
outdated, or the same file sent twice. A failure does not stop the others. */
export async function sendConvocations(
  mailingId: number,
  batch: ConvocationToSend[],
): Promise<{ success: true; results: ConvocationResult[] } | Failure> {
  const admin = await requirePermission(Permission.ADMIN)
  const parsed = convocationBatchSchema.safeParse(batch)
  if (!parsed.success || !Number.isInteger(mailingId)) return INVALID_DATA
  if (!isMailEnabled()) return MAIL_DISABLED

  const mailing = await getActiveMailing(mailingId)
  if (!mailing) {
    return {
      success: false,
      error: "This mailing is not part of the active deferred session.",
    }
  }
  const examDate = formatDateOnlyValue(mailing.exam_date)

  const results: ConvocationResult[] = []
  for (const { rowNumber, values, resend } of parsed.data) {
    try {
      const sent = await getSentConvocations(
        mailing.session_id,
        mailing.exam_date,
        values.email,
      )
      const [row] = checkMailingRows(
        [{ rowNumber, values, errors: [] }],
        examDate,
        sent,
      )
      if (row.status === "blocked") {
        results.push({
          rowNumber,
          status: "skipped",
          message: row.errors.join(" "),
        })
        continue
      }
      if (row.status === "already_sent") {
        results.push({ rowNumber, status: "skipped", message: "Already sent." })
        continue
      }
      if (row.status === "changed" && !resend) {
        results.push({
          rowNumber,
          status: "skipped",
          message: "Already sent, with another room or other times.",
        })
        continue
      }

      const result = await sendConvocationEmail(
        values,
        mailing.id,
        Number(admin.sciper),
      )
      if (result.status !== "sent") {
        results.push({
          rowNumber,
          status: "failed",
          message: "The email could not be sent.",
        })
      } else if (result.sentEmailId === null) {
        results.push({
          rowNumber,
          status: "sent",
          message:
            "The email was sent, but its record could not be saved. Do not send it again.",
        })
      } else {
        results.push({ rowNumber, status: "sent" })
      }
    } catch (err) {
      // Only the check can throw: this email has not been sent
      log.error({ err, mailingId, rowNumber }, "Convocation not sent")
      results.push({
        rowNumber,
        status: "failed",
        message: "The convocation could not be checked, it was not sent.",
      })
    }
  }
  return { success: true, results }
}
