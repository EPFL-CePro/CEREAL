import { z } from "zod"

// The dates are converted in the browser exactly as before (new Date of the form and BO file values)
export const absenceSubmissionSchema = z.object({
  dateFrom: z.date(),
  dateTo: z.date(),
  certificateFileName: z.string().min(1),
  comment: z.string(),
  exams: z.array(
    z.object({
      examCode: z.string(),
      examName: z.string(),
      examDate: z.date(),
      startTime: z.string().nullable(),
      endTime: z.string().nullable(),
    }),
  ),
})

export type AbsenceSubmission = z.infer<typeof absenceSubmissionSchema>
