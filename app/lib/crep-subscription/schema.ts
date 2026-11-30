import z from "zod"

import { fileSpecsSchema } from "@/app/lib/crep/file-specs"
import { formatDateInputValue } from "@/app/lib/dates/date-time"

const todayString = () => formatDateInputValue(new Date())

// ---------- Reusable building blocks
/** Required YYYY-MM-DD date that must be after today */
const futureDate = (label: string) =>
  z.iso
    .date(`Please select ${label}.`)
    .refine((d) => d > todayString(), `The ${label} must be after today.`)

/** A numeric id, either as an n-digit string or as a positive integer */
const numericId = (digits: number, message: string) =>
  z.union(
    [
      z
        .string()
        .trim()
        .regex(new RegExp(`^\\d{${digits}}$`), message),
      z.number().int().positive(message),
    ],
    message,
  )

const sciper = (message: string) => numericId(6, message)

/** One file to print with its print settings. `file` is null for a reserved exam (not uploaded yet) */
const crepFileSchema = z.object({
  file: z
    .file()
    .mime("application/pdf", "Only PDF files are accepted.")
    .nullable(),
  specs: fileSpecsSchema,
})

export const crepSubscriptionSchema = z
  .object({
    course: z.object(
      {
        exam: z.object({
          code: z.string().trim().min(1),
          title: z.string().trim().min(1),
          teachers: z.array(
            z.object({ firstname: z.string(), name: z.string() }),
          ),
        }),
      },
      "Please select a course.",
    ),
    examDate: futureDate("an exam date"),
    desiredDeliveryDate: futureDate("a desired delivery date"),
    isReserved: z.boolean(),
    files: z.array(crepFileSchema).min(1, "Please upload at least one file."),
    financialCenter: numericId(4, "Insert a correct financial center."),
    contact: sciper("Please select a contact."),
    authorizedPersons: z
      .array(sciper("Please select a valid authorized person."))
      .optional(),
    remark: z.string(),
  })
  .refine((data) => data.desiredDeliveryDate <= data.examDate, {
    path: ["desiredDeliveryDate"],
    message: "Desired delivery date cannot be later than the exam date.",
    when: ({ value }) => {
      const v = value as { examDate?: string; desiredDeliveryDate?: string }
      return !!v.examDate && !!v.desiredDeliveryDate
    },
  })
  // A reserved exam has no file yet, the others need a real file in each entry
  .refine(
    (data) => data.isReserved || data.files.every((f) => f.file !== null),
    { path: ["files"], message: "Please upload at least one file." },
  )

export type CrepSubscription = z.infer<typeof crepSubscriptionSchema>
