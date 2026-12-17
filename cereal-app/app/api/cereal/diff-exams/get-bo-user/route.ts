// app/api/cereal/diff-exams/get-bo-user/route.ts
import { NextResponse } from "next/server"

import { analyzeStudentBORows } from "@/app/lib/accommodations/student-accommodations"
import { getBOFileRowsForSciper } from "@/app/lib/files/deferred-exams-files"
import { logger } from "@/app/lib/logger"
import { auth } from "@/auth"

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
