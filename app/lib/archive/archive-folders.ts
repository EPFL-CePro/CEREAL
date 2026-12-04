import "server-only"
import { mkdir, rmdir, rm } from "fs/promises"
import path from "path"

// Archive tree: CODE_PREFIX/ACADEMIC_YEAR/CODE_GROUP/COURSE_CODE (ex. CS/2025-2026/CS-4XX/CS-433)

// CS-433 -> CS/2025-2026/CS-4XX/CS-433, CMS-ADM1 -> CMS/2025-2026/CMS-AXX/CMS-ADM1. Null if the course code has no "-".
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

// Swiss time (the container runs in UTC), ex. 2026_10_15_115900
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

// Diagnosis of an archiving server error, for the logs (never sent to the user)
export function describeArchiveError(err: unknown): string {
  const code = (err as NodeJS.ErrnoException | null)?.code

  if (code === "EROFS") return "The NAS folder is mounted read-only"
  if (code === "EACCES") return "The server cannot write inside the NAS folder"
  if (err instanceof Error && err.message.includes("ENOENT")) {
    return "The unzip command is not available"
  }
  return err instanceof Error ? err.message : String(err)
}

// Creates the missing folders of the course path and returns them, deepest first
// (mkdir returns the first folder it had to create: the created folders are this one and its children)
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

// Returns null if the folder already exists: another upload of the same course in the same second.
// Not recursive, so that two simultaneous uploads cannot extract into the same folder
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

// Removes a partially extracted archive and the empty parent folders created for it
// (rmdir refuses a folder filled in the meantime by another upload: stop there)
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
