import { describe, expect, it } from "vitest"

import {
  courseArchivePath,
  describeArchiveError,
} from "@/app/lib/archive/archive-folders"

describe("courseArchivePath", () => {
  it("builds the archive path of a course", () => {
    expect(courseArchivePath("2025-2026", "CS-433")).toBe(
      "CS/2025-2026/CS-4XX/CS-433",
    )
  })

  it("uses the first character after the dash for the group", () => {
    expect(courseArchivePath("2025-2026", "CMS-ADM1")).toBe(
      "CMS/2025-2026/CMS-AXX/CMS-ADM1",
    )
  })

  it("returns null if the course code has no dash", () => {
    expect(courseArchivePath("2025-2026", "CS433")).toBeNull()
  })

  it("returns null if nothing follows the dash", () => {
    expect(courseArchivePath("2025-2026", "CS-")).toBeNull()
  })
})

describe("describeArchiveError", () => {
  const nodeError = (code: string, syscall?: string) =>
    Object.assign(new Error(code), { code, syscall })

  it.each([
    [nodeError("EROFS"), "The NAS folder is mounted read-only"],
    [nodeError("EACCES"), "The server cannot write inside the NAS folder"],
    [
      nodeError("ENOENT", "spawn unzip"),
      "The unzip command is not available",
    ],
  ])("explains the known server errors (%s)", (err, expected) => {
    expect(describeArchiveError(err)).toBe(expected)
  })

  it("does not blame unzip for a missing folder", () => {
    expect(describeArchiveError(nodeError("ENOENT", "mkdir"))).toBe("ENOENT")
  })

  it("keeps the message of the other errors", () => {
    expect(describeArchiveError(new Error("Disk full"))).toBe("Disk full")
    expect(describeArchiveError("oops")).toBe("oops")
  })
})
