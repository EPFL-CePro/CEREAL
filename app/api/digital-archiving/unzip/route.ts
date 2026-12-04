import { execFile } from "child_process"
import { createWriteStream } from "fs"
import { mkdtemp, mkdir, rm, rmdir } from "fs/promises"
import { tmpdir } from "os"
import path from "path"
import { Readable } from "stream"
import { pipeline } from "stream/promises"
import { promisify } from "util"

import { type NextRequest, NextResponse } from "next/server"

import { z } from "zod"

import {
  courseArchivePath,
  describeArchiveError,
  uploadFolderName,
} from "@/app/lib/archive/archive-folders"
import {
  giveToArchiveOwner,
  grantTeachersFullControl,
} from "@/app/lib/archive/archive-permissions"
import {
  checkZipEntries,
  IGNORED_ENTRIES,
  listZipEntries,
} from "@/app/lib/archive/archive-zip"
import { archiveUploadSchema } from "@/app/lib/archive/schema"
import { auth } from "@/auth"

import type { ReadableStream } from "stream/web"

export const runtime = "nodejs"

const execFileAsync = promisify(execFile)
const archiveDir = process.env.ARCHIVE_EXAMS_DIR

const SERVER_ERROR_MESSAGE =
  "The archive could not be saved because of a server problem. Please contact CePro."

function jsonError(error: string, status: number) {
  return NextResponse.json({ error }, { status })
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
  if (!parsed.success) {
    return NextResponse.json(
      {
        success: false,
        error: "Please check the form for errors.",
        fieldErrors: z.flattenError(parsed.error).fieldErrors,
      },
      { status: 400 },
    )
  }
  const { fileName, numberCopies, academicYear, courseCode } = parsed.data

  // The course code must belong to a known prefix of the archive tree
  const coursePath = courseArchivePath(academicYear, courseCode)
  if (!coursePath) {
    return NextResponse.json(
      {
        success: false,
        error: "Please check the form for errors.",
        fieldErrors: { courseCode: ["This course cannot be archived."] },
      },
      { status: 400 },
    )
  }

  const courseDir = path.join(archiveDir, coursePath)
  const tempDir = await mkdtemp(path.join(tmpdir(), "cereal-digital-archive-"))
  const tempZipPath = path.join(tempDir, "upload.zip")
  // Folders created by this upload, removed if it fails
  let uploadDir: string | null = null
  const createdDirs: string[] = []

  try {
    await pipeline(
      Readable.fromWeb(req.body as unknown as ReadableStream<Uint8Array>),
      createWriteStream(tempZipPath),
    )

    const entries = await listZipEntries(tempZipPath)
    const zipError = checkZipEntries(entries, numberCopies)
    if (zipError) {
      return NextResponse.json({ error: zipError }, { status: 400 })
    }

    // mkdir returns the first folder it had to create: the folders created by this upload are this one and its children
    const firstCreatedDir = await mkdir(courseDir, { recursive: true })
    if (firstCreatedDir) {
      for (let dir = courseDir; ; dir = path.dirname(dir)) {
        createdDirs.push(dir)
        if (dir === firstCreatedDir) break
      }
    }

    const newUploadDir = path.join(courseDir, uploadFolderName(new Date()))
    try {
      // Not recursive, so that two simultaneous uploads of the same course cannot extract into the same folder
      await mkdir(newUploadDir)
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code !== "EEXIST") throw err
      return NextResponse.json(
        {
          error: `Another archive of the exam ${courseCode} has just been uploaded, try again in a few seconds`,
        },
        { status: 409 },
      )
    }
    uploadDir = newUploadDir

    const start = performance.now()
    // -j: flatten the ZIP folders, -n: never overwrite, -C: case-insensitive patterns (.pdf / .PDF)
    await execFileAsync(
      "unzip",
      [
        "-q",
        "-j",
        "-n",
        "-C",
        tempZipPath,
        "*.pdf",
        "-x",
        ...IGNORED_ENTRIES,
        "-d",
        newUploadDir,
      ],
      {
        maxBuffer: 1024 * 1024 * 20,
      },
    )
    const durationMs = Math.round(performance.now() - start)

    // On a NAS share, the ownership can be forced by the mount options and chown refused: the extraction is still valid
    await giveToArchiveOwner(
      archiveDir,
      [newUploadDir, ...createdDirs],
      newUploadDir,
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

    // Do not leave a partially extracted archive
    if (uploadDir) {
      await rm(uploadDir, { recursive: true, force: true }).catch(
        (cleanupErr) => console.error(cleanupErr),
      )
    }
    // Nor the empty parent folders created for it (rmdir refuses a folder filled in the meantime by another upload)
    for (const dir of createdDirs) {
      if (
        await rmdir(dir).then(
          () => false,
          () => true,
        )
      )
        break
    }

    // The details are in the logs: the user only needs to know who to contact
    return NextResponse.json({ error: SERVER_ERROR_MESSAGE }, { status: 500 })
  } finally {
    await rm(tempDir, { recursive: true, force: true })
  }
}
