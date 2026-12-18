import { mkdtemp, rm } from "fs/promises"
import { tmpdir } from "os"
import path from "path"

import { type NextRequest, NextResponse } from "next/server"

import { z } from "zod"

import { sendArchivingConfirmationEmail } from "@/areas/archiving/digital-archiving/mail"
import { digitalArchiveUploadSchema } from "@/areas/archiving/digital-archiving/schemas"
import {
  courseArchivePath,
  createCourseDir,
  createUploadDir,
  describeArchiveError,
  removeFailedUpload,
} from "@/areas/archiving/digital-archiving/server/folders"
import {
  giveToArchiveOwner,
  grantTeachersFullControl,
} from "@/areas/archiving/digital-archiving/server/permissions"
import {
  checkZipEntries,
  extractPdfs,
  listZipEntries,
  listZipSymlinks,
  saveZip,
} from "@/areas/archiving/digital-archiving/server/zip"
import { auth } from "@/auth"
import { logger } from "@/lib/logger"

const log = logger.child({ route: "/api/digital-archiving/unzip" })

export const runtime = "nodejs"

const archiveDir = process.env.ARCHIVE_EXAMS_DIR

function jsonError(error: string, status: number) {
  return NextResponse.json({ success: false, error }, { status })
}

// Neutral for the client, the cause only in dev
function serverError(cause: string) {
  return NextResponse.json(
    {
      success: false,
      error: "Internal server error",
      ...(process.env.NODE_ENV !== "production" && { details: cause }),
    },
    { status: 500 },
  )
}

function invalidForm(fieldErrors: Record<string, string[] | undefined>) {
  return NextResponse.json(
    { success: false, error: "Please check the form for errors.", fieldErrors },
    { status: 400 },
  )
}

// Malformed header: undefined, rejected by the schema
function decodeHeader(value: string | null) {
  try {
    return decodeURIComponent(value ?? "")
  } catch {
    return undefined
  }
}

// Extracts the ZIP into CODE_PREFIX/YEAR/CODE_GROUP/COURSE_CODE/TIMESTAMP
export async function POST(req: NextRequest) {
  // 1. Check session and config
  const session = await auth()
  if (!session?.user) return jsonError("Unauthorized", 401)
  if (!archiveDir) {
    log.error("ARCHIVE_EXAMS_DIR is not set")
    return serverError("ARCHIVE_EXAMS_DIR is not set")
  }
  if (!req.body) return jsonError("Missing ZIP file", 400)

  // 2. Validate the form
  const params = req.nextUrl.searchParams
  const parsed = digitalArchiveUploadSchema.safeParse({
    academicYear: params.get("academicYear"),
    course: {
      exam: {
        code: params.get("courseCode"),
        title: params.get("courseTitle"),
      },
    },
    numberCopies: Number(params.get("numberCopies")),
    papersManagement: params.get("papersManagement"),
    fileName: decodeHeader(req.headers.get("x-archive-name")),
  })
  if (!parsed.success)
    return invalidForm(z.flattenError(parsed.error).fieldErrors)
  const { numberCopies, academicYear, papersManagement } = parsed.data
  const { code: courseCode, title: courseTitle } = parsed.data.course.exam

  const coursePath = courseArchivePath(academicYear, courseCode)
  if (!coursePath)
    return invalidForm({ course: ["This course cannot be archived."] })

  // 3. Prepare the paths
  const courseDir = path.join(archiveDir, coursePath)
  let tempDir: string | null = null
  // Removed if the upload fails
  let uploadDir: string | null = null
  let createdDirs: string[] = []

  try {
    // 4. Save and check the ZIP
    tempDir = await mkdtemp(path.join(tmpdir(), "cereal-digital-archive-"))
    const tempZipPath = path.join(tempDir, "upload.zip")
    await saveZip(req.body, tempZipPath)

    const zipError = checkZipEntries(
      await listZipEntries(tempZipPath),
      numberCopies,
    )
    if (zipError) return jsonError(zipError, 400)

    const [symlink] = await listZipSymlinks(tempZipPath)
    if (symlink) return jsonError(`The ZIP contains a link: ${symlink}`, 400)

    // 5. Create the upload folder
    createdDirs = await createCourseDir(courseDir)
    uploadDir = await createUploadDir(courseDir, new Date())
    if (!uploadDir)
      return jsonError(
        `Another archive of the exam ${courseCode} has just been uploaded, try again in a few seconds`,
        409,
      )

    // 6. Extract the PDFs
    const start = performance.now()
    await extractPdfs(tempZipPath, uploadDir)
    const durationMs = Math.round(performance.now() - start)

    // 7. Set the owner and the teachers rights
    await giveToArchiveOwner(archiveDir, [uploadDir, ...createdDirs], uploadDir)

    const permissionsGranted = await grantTeachersFullControl(
      academicYear,
      courseCode,
      coursePath,
      tempDir,
    )

    // 8. Send the confirmation email (a failure is only a warning)
    const result = await sendArchivingConfirmationEmail({
      registrantEmail: session.user.email ?? "",
      courseName: `${courseCode} - ${courseTitle}`,
      academicYear,
      pdfsNumber: numberCopies,
      papersManagement,
      nasPath: coursePath,
    })
    let warning: string | undefined
    if (result.status !== "sent") {
      // The email is CePro's only copy of the papers management choice
      log.error(
        {
          courseCode,
          academicYear,
          user: session.user.email,
          papersManagement,
        },
        "Archiving confirmation email not sent",
      )
      warning =
        "Your exam has been archived, but the confirmation email could not be sent."
    }

    // 9. Answer
    return NextResponse.json({
      success: true,
      warning,
      destination: coursePath,
      // Checked equal by checkZipEntries
      numberOfPdfs: numberCopies,
      durationMs,
      permissionsGranted,
    })
  } catch (err) {
    const cause = describeArchiveError(err)
    log.error(
      { err, courseCode, academicYear, user: session.user.email, cause },
      "Digital archiving failed",
    )
    await removeFailedUpload(uploadDir, createdDirs)
    return serverError(cause)
  } finally {
    if (tempDir) await rm(tempDir, { recursive: true, force: true })
  }
}
