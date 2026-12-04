import { mkdir, mkdtemp, readdir, rm, writeFile } from "fs/promises"
import { tmpdir } from "os"
import path from "path"

import { afterEach, beforeEach, describe, expect, it } from "vitest"

import {
  courseArchivePath,
  createCourseDir,
  createUploadDir,
  describeArchiveError,
  removeFailedUpload,
  uploadFolderName,
} from "@/app/lib/archive/archive-folders"

describe("uploadFolderName", () => {
  it("uses the Swiss time, in winter and in summer", () => {
    expect(uploadFolderName(new Date("2026-01-15T10:59:00Z"))).toBe(
      "2026_01_15_115900",
    )
    expect(uploadFolderName(new Date("2026-07-15T10:59:00Z"))).toBe(
      "2026_07_15_125900",
    )
  })
})

describe("upload folders on the NAS", () => {
  const date = new Date("2026-01-15T10:59:00Z")
  let root: string
  let courseDir: string

  beforeEach(async () => {
    root = await mkdtemp(path.join(tmpdir(), "archive-folders-"))
    courseDir = path.join(root, "CS/2025-2026/CS-4XX/CS-433")
  })

  afterEach(() => rm(root, { recursive: true, force: true }))

  it("refuses a second upload of the course in the same second", async () => {
    await createCourseDir(courseDir)

    expect(await createUploadDir(courseDir, date)).not.toBeNull()
    expect(await createUploadDir(courseDir, date)).toBeNull()
  })

  it("removes a failed first upload of a course with the folders it created", async () => {
    const createdDirs = await createCourseDir(courseDir)
    const uploadDir = await createUploadDir(courseDir, date)
    await writeFile(path.join(uploadDir!, "a.pdf"), "pdf")

    await removeFailedUpload(uploadDir, createdDirs)

    expect(await readdir(root)).toEqual([])
  })

  it("keeps the previous archives of the course", async () => {
    const previousArchive = path.join(courseDir, "2025_06_01_090000")
    await mkdir(previousArchive, { recursive: true })

    const createdDirs = await createCourseDir(courseDir)
    const uploadDir = await createUploadDir(courseDir, date)
    await removeFailedUpload(uploadDir, createdDirs)

    expect(await readdir(courseDir)).toEqual(["2025_06_01_090000"])
  })

  it("keeps the other courses of the year", async () => {
    const otherCourse = path.join(root, "CS/2025-2026/CS-4XX/CS-401")
    await mkdir(otherCourse, { recursive: true })

    const createdDirs = await createCourseDir(courseDir)
    const uploadDir = await createUploadDir(courseDir, date)
    await removeFailedUpload(uploadDir, createdDirs)

    expect(await readdir(path.dirname(courseDir))).toEqual(["CS-401"])
  })
})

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
