import { type NextRequest, NextResponse } from "next/server"

import { z } from "zod"

import { crepSubscriptionSchema } from "@/areas/crep/register/schemas"
import { schedulePrint } from "@/areas/crep/register/utils/print-schedule"
import { sendCrepSubscriptionConfirmationEmail } from "@/areas/crep/shared/mail"
import {
  deleteExamFolder,
  uploadExamFiles,
} from "@/areas/crep/shared/server/exam-files"
import { insertExamForPrint } from "@/areas/crep/shared/server/queries"
import { getTotalCopies } from "@/areas/crep/shared/utils/file-specs"
import { auth } from "@/auth"
import {
  fetchMultiplePersonsBySciper,
  fetchPersonBySciper,
  validateFinancialCenter,
} from "@/lib/epfl/epfl-api"
import { logger } from "@/lib/logger"
import { prisma } from "@/lib/prisma"

const log = logger.child({ route: "/api/crep" })

// Node.js runtime: the files are written on the NAS
export const runtime = "nodejs"

/**
 * Registers an exam for printing, with its files.
 * Body (multipart/form-data):
 * - `data`: JSON of the form, `files` being `{ specs }[]`
 * - `files`: the PDF files, in the same order as `data.files` (none for a reserved exam)
 */
export async function POST(req: NextRequest) {
  const session = await auth()
  const registeredBy = session?.user?.email
  if (!registeredBy) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 },
    )
  }

  // Validate data
  const formData = await req.formData()
  const json = JSON.parse(String(formData.get("data")))
  const files = formData.getAll("files") as File[]
  const parsed = crepSubscriptionSchema.safeParse({
    ...json,
    files: json.files?.map((f: { specs: unknown }, i: number) => ({
      file: files[i] ?? null,
      specs: f.specs,
    })),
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
  const data = parsed.data

  // Validate financial center
  const financialCenterExists = await validateFinancialCenter(
    String(data.financialCenter),
  )
  if (typeof financialCenterExists === "string") {
    return NextResponse.json(
      {
        success: false,
        error:
          "We could not verify the financial center right now. Please try again in a few minutes.",
      },
      { status: 503 },
    )
  } else if (!financialCenterExists) {
    return NextResponse.json(
      {
        success: false,
        error: "Please check the form for errors.",
        fieldErrors: {
          financialCenter: ["Please enter a valid financial center."],
        },
      },
      { status: 400 },
    )
  }

  // Enrich
  const authorizedPersons = data.authorizedPersons?.length
    ? (
        await fetchMultiplePersonsBySciper(data.authorizedPersons.join(","))
      ).map((person) => ({
        id: person?.id,
        email: person?.email,
        name: person ? `${person.firstname} ${person.lastname}` : "",
      }))
    : []
  const { id, email, firstname, lastname } = await fetchPersonBySciper(
    String(data.contact),
  )
  const { code: examCode, title, teachers } = data.course.exam
  const examName = `${title} (${teachers.map((t) => `${t.firstname} ${t.name}`).join(", ")})`

  // Files to print with their print settings. A reserved exam has a single file, not uploaded yet.
  const printFiles = data.files.map(({ file, specs }) => ({
    file_name: file?.name ?? null,
    ...specs,
  }))

  // Schedule print
  const { printDate, status } = await schedulePrint({
    desiredDeliveryDate: data.desiredDeliveryDate,
    totalCopies: getTotalCopies(printFiles),
    isReserved: data.isReserved,
  })

  // Insert
  const examId = await insertExamForPrint(
    {
      exam_name: examName,
      exam_code: examCode,
      exam_date: new Date(data.examDate),
      print_date: printDate,
      contact: JSON.stringify({ id, email, firstname, lastname }),
      authorized_persons: JSON.stringify(authorizedPersons),
      remark: data.remark || null,
      status,
      registered_by: registeredBy,
      financial_center: String(data.financialCenter),
      desired_date: new Date(data.desiredDeliveryDate),
    },
    printFiles,
  )

  // Upload. The folder name needs the exam id: the exam is removed if the upload fails.
  if (!data.isReserved) {
    const folderName = `${examId}_${examCode}_${lastname}_${data.desiredDeliveryDate}`
    try {
      await uploadExamFiles(
        data.files.flatMap(({ file }) => (file ? [file] : [])),
        folderName,
      )
    } catch (err) {
      log.error({ err, examId, folderName }, "CREP exam files not saved")
      await deleteExamFolder(folderName).catch((err) =>
        log.error({ err, folderName }, "Exam folder not deleted"),
      )
      await prisma.crep.delete({ where: { id: examId } })
      return NextResponse.json(
        {
          success: false,
          error:
            "An error occurred while uploading exam files. Please try again.",
        },
        { status: 500 },
      )
    }
  }

  // The exam is saved: a failed email is only a warning
  const result = await sendCrepSubscriptionConfirmationEmail({
    examCode,
    examName,
    examDate: data.examDate,
    desiredDate: data.desiredDeliveryDate,
    contact: { firstname, lastname, email },
    authorizedPersonEmails: authorizedPersons.flatMap(({ email }) =>
      email ? [email] : [],
    ),
    files: printFiles,
    remark: data.remark || null,
    status,
    registrantEmail: registeredBy,
  })
  const warning =
    result.status === "sent"
      ? undefined
      : "Your exam has been registered, but the confirmation email could not be sent."

  return NextResponse.json({ success: true, examCode, status, warning })
}
