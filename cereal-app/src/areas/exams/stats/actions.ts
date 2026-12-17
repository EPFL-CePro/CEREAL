"use server"
// TODO - Move the reads only used by pages to server/queries.ts (import "server-only")

import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"

export async function getExamCountsByAcademicYearAndService(
  semester: number | null,
): Promise<{ academicYearId: string; serviceId: number; count: number }[]> {
  await requirePermission(Permission.ADMIN)
  const rows = await prisma.exam.groupBy({
    by: ["academic_year_id", "service_id"],
    where: {
      NOT: [
        { academic_year_id: null },
        { academic_year_id: "" },
        { service_id: null },
      ],
      ...(semester !== null ? { exam_semester: String(semester) } : {}),
    },
    _count: { _all: true },
    orderBy: { academic_year_id: "asc" },
  })
  return rows.map((row) => ({
    academicYearId: row.academic_year_id as string,
    serviceId: row.service_id as number,
    count: row._count._all,
  }))
}

export async function getCopyAndPageCountsByAcademicYear(
  semester: number | null,
): Promise<{ academicYearId: string; copies: number; pages: number }[]> {
  await requirePermission(Permission.ADMIN)
  const rows = await prisma.$queryRaw<
    { academic_year_id: string; copies: unknown; pages: unknown }[]
  >`
        SELECT academic_year_id,
                COALESCE(SUM(nb_students), 0) AS copies,
                COALESCE(SUM(nb_students * nb_pages), 0) AS pages
        FROM exam
        WHERE academic_year_id IS NOT NULL AND academic_year_id <> ''
          AND (${semester} IS NULL OR exam_semester = ${semester})
        GROUP BY academic_year_id
        ORDER BY academic_year_id ASC
    `
  return rows.map((row) => ({
    academicYearId: row.academic_year_id,
    copies: Number(row.copies),
    pages: Number(row.pages),
  }))
}
