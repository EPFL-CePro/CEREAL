import { mkdtemp, rm } from "fs/promises"
import { tmpdir } from "os"
import path from "path"

import { type NextRequest, NextResponse } from "next/server"

import { z } from "zod"

import {
  courseArchivePath,
  createCourseDir,
  createUploadDir,
  describeArchiveError,
  removeFailedUpload,
} from "@/app/lib/archive/archive-folders"
import {
  giveToArchiveOwner,
  grantTeachersFullControl,
} from "@/app/lib/archive/archive-permissions"
import {
  checkZipEntries,
  extractPdfs,
  listZipEntries,
  saveZip,
} from "@/app/lib/archive/archive-zip"
import { archiveUploadSchema } from "@/app/lib/archive/schema"
import { auth } from "@/auth"

export const runtime = "nodejs"

const archiveDir = process.env.ARCHIVE_EXAMS_DIR

function jsonError(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status })
}

function invalidForm(fieldErrors: Record<string, string[] | undefined>) {
  return NextResponse.json(
    { success: false, error: "Please check the form for errors.", fieldErrors },
    { status: 400 },
  )
}

// decodeURIComponent throws on a malformed header: undefined makes the schema answer "Invalid ZIP filename."
function decodeHeader(value: string | null) {
  try {
    return decodeURIComponent(value ?? "")
  } catch {
    return undefined
  }
}

// Archive tree: CODE_PREFIX/ACADEMIC_YEAR/CODE_GROUP/COURSE_CODE/UPLOAD_TIMESTAMP (missing folders are created)
// Each upload is extracted flat inside its own timestamped folder: the previous archives of the course are never touched
export async function POST(req: NextRequest) {
  const session = await auth()
  if (!session?.user) return jsonError("Unauthorized", 401)
  if (!archiveDir) return jsonError("ARCHIVE_EXAMS_DIR is not set", 500)
  if (!req.body) return jsonError("Missing ZIP file", 400)

  // Validate user input
  const parsed = archiveUploadSchema.safeParse({
    fileName: decodeHeader(req.headers.get("x-archive-name")),
    ...Object.fromEntries(req.nextUrl.searchParams),
  })
  if (!parsed.success)
    return invalidForm(z.flattenError(parsed.error).fieldErrors)
  const { fileName, numberCopies, academicYear, courseCode } = parsed.data

  // The course code must belong to a known prefix of the archive tree
  const coursePath = courseArchivePath(academicYear, courseCode)
  if (!coursePath)
    return invalidForm({ courseCode: ["This course cannot be archived."] })

  const courseDir = path.join(archiveDir, coursePath)
  const tempDir = await mkdtemp(path.join(tmpdir(), "cereal-digital-archive-"))
  const tempZipPath = path.join(tempDir, "upload.zip")
  // Folders created by this upload, removed if it fails
  let uploadDir: string | null = null
  let createdDirs: string[] = []

  try {
    await saveZip(req.body, tempZipPath)

    const zipError = checkZipEntries(
      await listZipEntries(tempZipPath),
      numberCopies,
    )
    if (zipError) return jsonError(zipError, 400)

    createdDirs = await createCourseDir(courseDir)
    uploadDir = await createUploadDir(courseDir, new Date())
    if (!uploadDir)
      return jsonError(
        `Another archive of the exam ${courseCode} has just been uploaded, try again in a few seconds`,
        409,
      )

    const start = performance.now()
    await extractPdfs(tempZipPath, uploadDir)
    const durationMs = Math.round(performance.now() - start)

    // On a NAS share, the ownership can be forced by the mount options and chown refused: the extraction is still valid
    await giveToArchiveOwner(
      archiveDir,
      [uploadDir, ...createdDirs],
      uploadDir,
    ).catch((ownerErr) =>
      console.error(
        "Unable to give the archived files to the archive owner",
        ownerErr,
      ),
    )

    // The archive is kept even without the teachers rights: the page asks to warn CePro
    const permissionsGranted = await grantTeachersFullControl(
      academicYear,
      courseCode,
      coursePath,
      tempDir,
    )

    return NextResponse.json({
      success: true,
      fileName,
      destination: coursePath,
      // Equal to the number of PDFs in the ZIP: checked by checkZipEntries
      numberOfPdfs: numberCopies,
      durationMs,
      durationSeconds: durationMs / 1000,
      permissionsGranted,
    })
  } catch (err) {
    console.error(
      "Digital archiving failed",
      {
        courseCode,
        academicYear,
        user: session.user.email,
        cause: describeArchiveError(err),
      },
      err,
    )
    await removeFailedUpload(uploadDir, createdDirs)

    return NextResponse.json(
      {
        success: false,
        error: "Internal server error",
        ...(process.env.NODE_ENV !== "production" && {
          details: describeArchiveError(err),
        }),
      },
      { status: 500 },
    )
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}
