import "server-only"

import { type CrepExam, type NewCrepFile } from "@/areas/crep/shared/types"
import {
  examBlockingPrintStatus,
  type RegisteredStatus,
} from "@/areas/crep/shared/utils/exam-status"
import {
  getTotalCopies,
  pickFileSpecs,
} from "@/areas/crep/shared/utils/file-specs"
import { getPrintDurationMinutes } from "@/areas/crep/shared/utils/print-duration"
import { prisma } from "@/lib/prisma"

export type CrepExamPrintTiming = Pick<
  CrepExam,
  "print_date" | "print_duration"
>

// DTO of one exam registered for printing
export type NewCrepExam = {
  exam_code: string
  exam_name: string
  exam_date: Date
  desired_date: Date
  print_date: Date // wall-clock time, stored as UTC like every DATETIME read by Prisma
  contact: string // JSON of the contact person
  authorized_persons: string // JSON of the authorized persons
  remark: string | null
  status: RegisteredStatus
  registered_by: string
  financial_center: string
}

// One file of the exam, `file_name` is null for a reserved exam (not uploaded yet)

/**
 * Printings that occupy the printer between @from and @until (excluded)
 * @param from
 * @param until
 */
export async function getBlockingExamsBetweenDates(
  from: Date,
  until: Date,
): Promise<CrepExamPrintTiming[]> {
  return await prisma.crep.findMany({
    where: {
      print_date: { gte: from, lt: until },
      status: { in: examBlockingPrintStatus },
    },
    select: {
      print_date: true,
      print_duration: true,
    },
  })
}

// The exam and its files, all or nothing.
export async function insertExamForPrint(
  exam: NewCrepExam,
  files: NewCrepFile[],
): Promise<number> {
  if (files.length === 0) throw new Error("An exam needs at least one file")

  return prisma.$transaction(async (tx) => {
    const { id } = await tx.crep.create({
      data: {
        ...exam,
        print_duration: getPrintDurationMinutes(getTotalCopies(files)),
      },
      select: { id: true },
    })

    // The files inserted at registration are not logged one by one (see the `crep_file_after_insert` trigger).
    // Scoped to this exam: a session variable survives a rollback and stays on the pooled connection.
    await tx.$executeRaw`SET @crep_registering = ${id}`
    try {
      await tx.crep_file.createMany({
        data: files.map((file) => ({
          crep_id: id,
          file_name: file.file_name,
          ...pickFileSpecs(file),
        })),
      })
    } finally {
      await tx.$executeRaw`SET @crep_registering = NULL`
    }

    return id
  })
}
