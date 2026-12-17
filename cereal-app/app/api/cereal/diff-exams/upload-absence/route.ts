// app/api/cereal/diff-exams/upload-absence/route.ts
import { type NextRequest, NextResponse } from "next/server"

import { uploadAbsenceFile } from "@/app/lib/files/deferred-exams-files"
import { logger } from "@/app/lib/logger"
import { auth } from "@/auth"

const log = logger.child({ route: "/api/cereal/diff-exams/upload-absence" })

// ensure Node.js runtime (needed for fs / NAS)
export const runtime = "nodejs"

export async function POST(req: NextRequest) {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  const formData = await req.formData()
  const file = formData.get("file")

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 })
  }

  try {
    const fileName = await uploadAbsenceFile(file)

    return NextResponse.json({
      fileName,
    })
  } catch (err) {
    log.error({ err }, "Absence file not saved")
    return NextResponse.json({ error: "Failed to save file" }, { status: 500 })
  }
}
