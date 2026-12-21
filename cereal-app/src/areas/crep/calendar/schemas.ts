import z from "zod"

const amount = (name: string) =>
  z
    .number(`The ${name} must be a number.`)
    .min(0, `The ${name} can't be negative.`)

/** The fields of a CREP exam editable in the calendar modal, only the changed ones are sent */
export const crepChangesSchema = z
  .object({
    remark: z.string("The remark must be a text.").nullable(),
    repro_remark: z.string("The Repro remark must be a text.").nullable(),
    /** "2026-12-18" */
    desired_date: z.iso.date("Please enter a valid desired date."),
    /** "2026-12-18" */
    exam_date: z.iso.date("Please enter a valid exam date."),
    // TODO - Use numericId(4, …) like the register form once the old financial centers (FC…, CF…, more than 4 characters) are fixed
    financial_center: z
      .string("The financial center must be a text.")
      .max(10, "The financial center can't be longer than 10 characters."),
    /** JSON list of the authorized persons */
    authorized_persons: z.string("The authorized persons must be a text."),
    order_number: z
      .string("The order number must be a text.")
      .max(32, "The order number can't be longer than 32 characters.")
      .nullable(),
    boxes: amount("number of boxes").int(
      "The number of boxes must be a whole number.",
    ),
    price_unit: amount("unit price"),
    price_total: amount("total price"),
  })
  .partial()
  .strict()

export type CrepChanges = z.infer<typeof crepChangesSchema>
