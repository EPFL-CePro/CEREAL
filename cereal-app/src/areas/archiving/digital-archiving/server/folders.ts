import "server-only"
import { mkdir, rmdir, rm } from "fs/promises"
import path from "path"

// CS-433 -> CS/2025-2026/CS-4XX/CS-433, null if no "-"
export function courseArchivePath(
  academicYear: string,
  courseCode: string,
): string | null {
  const match = /^([^-]+)-(.)/.exec(courseCode)
  if (!match) return null

  const [, codePrefix, firstChar] = match
  return path.join(
    codePrefix,
    academicYear,
    `${codePrefix}-${firstChar}XX`,
    courseCode,
  )
}

// Swiss time, ex. 2026_10_15_115900
export function uploadFolderName(date: Date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: "Europe/Zurich",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  )
  return `${parts.year}_${parts.month}_${parts.day}_${parts.hour}${parts.minute}${parts.second}`
}

// For the logs only, never sent to the user
export function describeArchiveError(err: unknown): string {
  const { code, syscall } = (err ?? {}) as NodeJS.ErrnoException

  if (code === "EROFS") return "The NAS folder is mounted read-only"
  if (code === "EACCES") return "The server cannot write inside the NAS folder"
  // Not a missing folder: unzip itself cannot be launched
  if (code === "ENOENT" && syscall?.startsWith("spawn")) {
    return "The unzip command is not available"
  }
  return err instanceof Error ? err.message : String(err)
}

// Returns the created folders, deepest first
export async function createCourseDir(courseDir: string) {
  const createdDirs: string[] = []
  const firstCreatedDir = await mkdir(courseDir, { recursive: true })
  if (firstCreatedDir) {
    for (let dir = courseDir; ; dir = path.dirname(dir)) {
      createdDirs.push(dir)
      if (dir === firstCreatedDir) break
    }
  }
  return createdDirs
}

// Null if another upload of the course took the same second
export async function createUploadDir(courseDir: string, date: Date) {
  const uploadDir = path.join(courseDir, uploadFolderName(date))
  try {
    await mkdir(uploadDir)
    return uploadDir
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === "EEXIST") return null
    throw err
  }
}

// Removes the upload and its parent folders while they are empty
export async function removeFailedUpload(
  uploadDir: string | null,
  createdDirs: string[],
) {
  if (uploadDir) {
    await rm(uploadDir, { recursive: true, force: true }).catch((err) =>
      console.error(err),
    )
  }
  for (const dir of createdDirs) {
    const removed = await rmdir(dir).then(
      () => true,
      () => false,
    )
    if (!removed) break
  }
}
