import z from "zod"

import {
  PAPERS_MANAGEMENT_MESSAGES,
  type PapersManagement,
} from "@/areas/archiving/digital-archiving/utils/papers-management"

/** A folder name that cannot escape its parent */
export function isSafePathSegment(segment: string): boolean {
  return (
    segment.length > 0 && !segment.startsWith(".") && !/[\\/\0]/.test(segment)
  )
}

const isZipName = (name: string) => name.toLowerCase().endsWith(".zip")

export const digitalArchiveSchema = z.object({
  // academicYear and course code are used in the NAS path: strict format
  academicYear: z
    .string("Please select an academic year.")
    .regex(/^\d{4}-\d{4}$/, "Invalid academic year (ex. 2025-2026)."),
  course: z.object(
    {
      exam: z.object({
        code: z
          .string()
          .trim()
          .refine(isSafePathSegment, "Invalid course code (ex. CS-433)."),
        title: z.string().trim().min(1),
      }),
    },
    "Please select a course.",
  ),
  numberCopies: z
    .number("Please enter the number of copies (ex. 300).")
    .int("Please enter the number of copies (ex. 300).")
    .positive("Please enter the number of copies (ex. 300)."),
  file: z
    .file("Please upload a ZIP file.")
    .refine((file) => isZipName(file.name), "Only ZIP files are accepted."),
  papersManagement: z.enum(
    Object.keys(PAPERS_MANAGEMENT_MESSAGES) as [
      PapersManagement,
      ...PapersManagement[],
    ],
    "Please choose a papers management method.",
  ),
})

export type DigitalArchive = z.infer<typeof digitalArchiveSchema>

/** The route streams the ZIP: it validates its name instead of the file */
export const digitalArchiveUploadSchema = digitalArchiveSchema
  .omit({ file: true })
  .extend({
    fileName: z
      .string("Invalid ZIP filename.")
      .refine(isZipName, "Only ZIP files are accepted."),
  })

export type DigitalArchiveUpload = z.infer<typeof digitalArchiveUploadSchema>
