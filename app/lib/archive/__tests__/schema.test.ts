import { describe, expect, it } from "vitest"

import {
  digitalArchiveSchema,
  digitalArchiveUploadSchema,
  isSafePathSegment,
} from "@/app/lib/archive/schema"

const validInput = {
  academicYear: "2025-2026",
  course: {
    value: "CS-433|Machine learning",
    label: "CS-433 - Machine learning",
    exam: { code: "CS-433", title: "Machine learning", teachers: [] },
  },
  numberCopies: 300,
  file: new File(["zip"], "exam.zip"),
  papersManagement: "repro_destroy",
}

// Error message of a field, e.g. "course.exam.code"
function errorAt(input: unknown, path: string) {
  const result = digitalArchiveSchema.safeParse(input)
  return result.error?.issues.find((issue) => issue.path.join(".") === path)
    ?.message
}

describe("isSafePathSegment", () => {
  it("accepts a simple folder name", () => {
    expect(isSafePathSegment("CS-433")).toBe(true)
    expect(isSafePathSegment("2025-2026")).toBe(true)
  })

  it("rejects an empty segment", () => {
    expect(isSafePathSegment("")).toBe(false)
  })

  it('rejects names starting with a dot (".", "..", hidden files)', () => {
    expect(isSafePathSegment(".")).toBe(false)
    expect(isSafePathSegment("..")).toBe(false)
    expect(isSafePathSegment(".env")).toBe(false)
  })

  it("rejects path separators and null bytes", () => {
    expect(isSafePathSegment("a/b")).toBe(false)
    expect(isSafePathSegment("a\\b")).toBe(false)
    expect(isSafePathSegment("a\0b")).toBe(false)
  })
})

describe("digitalArchiveSchema", () => {
  it("accepts a valid archive and keeps only the course code and title", () => {
    const result = digitalArchiveSchema.safeParse(validInput)

    expect(result.success).toBe(true)
    expect(result.data?.course).toEqual({
      exam: { code: "CS-433", title: "Machine learning" },
    })
  })

  it("requires a course, a number of copies, a file and a papers management", () => {
    const empty = { academicYear: "2025-2026" }

    expect(errorAt(empty, "course")).toBe("Please select a course.")
    expect(errorAt(empty, "numberCopies")).toBe(
      "Please enter the number of copies (ex. 300).",
    )
    expect(errorAt(empty, "file")).toBe("Please upload a ZIP file.")
    expect(errorAt(empty, "papersManagement")).toBe(
      "Please choose a papers management method.",
    )
  })

  it("rejects a file that is not a ZIP", () => {
    expect(
      errorAt({ ...validInput, file: new File(["pdf"], "exam.pdf") }, "file"),
    ).toBe("Only ZIP files are accepted.")
  })

  it("rejects a course code that could escape the archive folder", () => {
    const course = { exam: { code: "../CS-433", title: "Machine learning" } }
    expect(errorAt({ ...validInput, course }, "course.exam.code")).toBe(
      "Invalid course code (ex. CS-433).",
    )
  })

  it.each(["2025/2026", "../2025-2026", "2025"])(
    "rejects the academic year %s, used in the NAS path",
    (academicYear) => {
      expect(errorAt({ ...validInput, academicYear }, "academicYear")).toBe(
        "Invalid academic year (ex. 2025-2026).",
      )
    },
  )

  // The route reads Number(param): 0 if missing, NaN if not a number
  it.each([0, Number.NaN, 1.5, -3])(
    "rejects %s copies",
    (numberCopies) => {
      expect(errorAt({ ...validInput, numberCopies }, "numberCopies")).toBe(
        "Please enter the number of copies (ex. 300).",
      )
    },
  )

  it("rejects an unknown papers management", () => {
    expect(
      errorAt({ ...validInput, papersManagement: "foo" }, "papersManagement"),
    ).toBe("Please choose a papers management method.")
  })
})

describe("digitalArchiveUploadSchema", () => {
  const { file: _file, ...uploadInput } = validInput

  it("validates the ZIP name instead of the file", () => {
    expect(
      digitalArchiveUploadSchema.safeParse({
        ...uploadInput,
        fileName: "exam.zip",
      }).success,
    ).toBe(true)
    expect(
      digitalArchiveUploadSchema.safeParse({
        ...uploadInput,
        fileName: "exam.pdf",
      }).success,
    ).toBe(false)
  })
})
