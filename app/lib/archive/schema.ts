import { z } from "zod"

// A single folder name, that cannot escape its parent folder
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
  // academicYear and courseCode are used to build the destination path, so their format is strictly checked
  academicYear: z
    .string("Please select an academic year.")
    .regex(/^\d{4}-\d{4}$/, "Invalid academic year (ex. 2025-2026)."),
  courseCode: z
    .string("Please select a course.")
    .refine(isSafePathSegment, "Invalid course code (ex. CS-433)."),
})

export type ArchiveUpload = z.infer<typeof archiveUploadSchema>
