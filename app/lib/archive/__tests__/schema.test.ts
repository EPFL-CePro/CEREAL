import { describe, expect, it } from "vitest"

import {
  archiveUploadSchema,
  isSafePathSegment,
} from "@/app/lib/archive/schema"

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

describe("archiveUploadSchema", () => {
  const valid = {
    fileName: "exam.zip",
    numberCopies: "300",
    academicYear: "2025-2026",
    courseCode: "CS-433",
    courseTitle: "Machine learning",
    papersManagement: "repro_destroy",
  }

  it("accepts a valid upload", () => {
    expect(archiveUploadSchema.safeParse(valid).success).toBe(true)
  })

  it("rejects an unknown papers management", () => {
    const result = archiveUploadSchema.safeParse({
      ...valid,
      papersManagement: "foo",
    })
    expect(result.success).toBe(false)
  })
})
