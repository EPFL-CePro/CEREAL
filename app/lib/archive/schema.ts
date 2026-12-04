import { z } from "zod"

// A folder name that cannot escape its parent
export function isSafePathSegment(segment: string): boolean {
  return (
    segment.length > 0 && !segment.startsWith(".") && !/[\\/\0]/.test(segment)
  )
}

export const archiveUploadSchema = z.object({
  fileName: z
    .string("Invalid ZIP filename.")
    .refine(
      (name) => name.toLowerCase().endsWith(".zip"),
      "The uploaded file must be a ZIP.",
    ),
  numberCopies: z.coerce
    .number("Please enter the number of copies (ex. 300).")
    .int("Please enter the number of copies (ex. 300).")
    .positive("Please enter the number of copies (ex. 300)."),
  // Used in the NAS path: strict format
  academicYear: z
    .string("Please select an academic year.")
    .regex(/^\d{4}-\d{4}$/, "Invalid academic year (ex. 2025-2026)."),
  courseCode: z
    .string("Please select a course.")
    .refine(isSafePathSegment, "Invalid course code (ex. CS-433)."),
})

export type ArchiveUpload = z.infer<typeof archiveUploadSchema>
