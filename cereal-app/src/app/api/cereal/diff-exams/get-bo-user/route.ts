// app/api/cereal/diff-exams/get-bo-user/route.ts
import { NextResponse } from "next/server"

import { getBOFileRowsForSciper } from "@/areas/deferred-exams/shared/server/files"
import { analyzeStudentBORows } from "@/areas/deferred-exams/shared/server/student-accommodations"
import { auth } from "@/auth"
import { logger } from "@/lib/logger"

const log = logger.child({ route: "/api/cereal/diff-exams/get-bo-user" })

// ensure Node.js runtime (needed for fs / NAS)
export const runtime = "nodejs"

export async function GET() {
  const session = await auth()

  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
  }

  try {
    const boFile = await getBOFileRowsForSciper(session.user.sciper)

    return NextResponse.json({
      boFile,
      accommodations: boFile === null ? null : analyzeStudentBORows(boFile),
    })
  } catch (err) {
    log.error({ err }, "BO file not read")
    return NextResponse.json(
      { error: "Failed to get BO file" },
      { status: 500 },
    )
  }
}
