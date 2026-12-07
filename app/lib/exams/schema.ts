import z from "zod"

const lookupId = z.number().int().positive()
const count = z.number().int().min(0).nullable()

/** The fields of an exam editable in the exams table, only the changed ones are sent */
export const examChangesSchema = z
  .object({
    service_level_id: lookupId,
    service_id: lookupId,
    exam_type_id: lookupId,
    exam_status_id: lookupId,
    /** "2026-12-18", or null to remove the date */
    exam_date: z.iso.date().nullable(),
    nb_students: count,
    nb_pages: count,
    remark: z.string(),
    responsible_id: lookupId.nullable(),
  })
  .partial()
  .strict()

export type ExamChanges = z.infer<typeof examChangesSchema>
