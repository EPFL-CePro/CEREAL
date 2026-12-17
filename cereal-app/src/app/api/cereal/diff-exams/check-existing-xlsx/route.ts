// app/api/cereal/diff-exams/check-existing-xlsx/route.ts
import { type NextRequest, NextResponse } from "next/server"

import { auth } from "@/auth"
import {
  getBOFileReadIssues,
  getExistingXLSXFileMetadata,
} from "@/areas/deferred-exams/shared/server/files"
import { logger } from "@/lib/logger"

const log = logger.child({
  route: "/api/cereal/diff-exams/check-existing-xlsx",
})

// ensure Node.js runtime (needed for fs / NAS)
export const runtime = "nodejs"

export async function GET(req: NextRequest) {
  const session = await auth()

  if (!session?.user.isAdmin) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const folderName = req.nextUrl.searchParams.get("folder_name")
  if (!folderName) {
    return NextResponse.json({ error: "Missing folder_name" }, { status: 400 })
  }

  try {
    const file = await getExistingXLSXFileMetadata(folderName)
    /* Only the BO file is checked: its dates and times are shown to the
    students. If the check fails, the file is still shown (issues unknown). */
    const issues =
      file && folderName === "BO"
        ? await getBOFileReadIssues().catch((error: unknown) => {
            log.error({ err: error }, "BO file issues not read")
            return null
          })
        : null

    return NextResponse.json({
      file,
      issues,
    })
  } catch (err) {
    log.error({ err }, "XLSX file not read")
    return NextResponse.json(
      { error: "Failed to get XLSX file" },
      { status: 500 },
    )
  }
}
