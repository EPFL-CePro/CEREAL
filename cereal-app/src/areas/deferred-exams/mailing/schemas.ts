import { z } from "zod"

import { parseTimeOfDay } from "@/lib/dates/time-of-day"

// Emails are sent one after the other: a small batch answers in a few seconds
export const MAILING_BATCH_SIZE = 10

const timeSchema = z.string().refine((value) => parseTimeOfDay(value) !== null)

// The other rules (day, address, duplicates...) are in checkMailingRows
export const mailingValuesSchema = z.object({
  email: z.string().min(1),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  examCode: z.string().min(1),
  examName: z.string().min(1),
  room: z.string().min(1),
  examDate: z.iso.date(),
  startTime: timeSchema,
  endTime: timeSchema,
})

export const newMailingSchema = z.object({
  dayId: z.int().positive(),
  fileName: z.string().min(1).max(255),
  rowCount: z.int().positive(),
})

export const convocationBatchSchema = z
  .array(
    z.object({
      rowNumber: z.int().positive(),
      values: mailingValuesSchema,
      // Chosen by the admin: send it again when the room or the times have changed
      resend: z.boolean(),
    }),
  )
  .min(1)
  .max(MAILING_BATCH_SIZE)

export type NewMailing = z.infer<typeof newMailingSchema>
export type ConvocationToSend = z.infer<typeof convocationBatchSchema>[number]
