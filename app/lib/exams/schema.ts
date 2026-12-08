import z from "zod"

const lookupId = (message: string) =>
  z.number(message).int(message).positive(message)

const count = (name: string) =>
  z
    .number(`The ${name} must be a number.`)
    .int(`The ${name} must be a whole number.`)
    .min(0, `The ${name} can't be negative.`)
    .nullable()

/** The fields of an exam editable in the exams table, only the changed ones are sent */
export const examChangesSchema = z
  .object({
    service_level_id: lookupId("Please choose a valid service level."),
    service_id: lookupId("Please choose a valid service."),
    exam_type_id: lookupId("Please choose a valid exam type."),
    exam_status_id: lookupId("Please choose a valid exam status."),
    /** "2026-12-18", or null to remove the date */
    exam_date: z.iso.date("Please enter a valid exam date.").nullable(),
    nb_students: count("number of students"),
    nb_pages: count("number of pages"),
    remark: z.string("The remark must be a text."),
    responsible_id: lookupId("Please choose a valid responsible.").nullable(),
  })
  .partial()
  .strict()

export type ExamChanges = z.infer<typeof examChangesSchema>
