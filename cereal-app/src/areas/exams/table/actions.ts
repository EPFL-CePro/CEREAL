"use server"
// TODO - Move the reads only used by pages to server/queries.ts (import "server-only")

import { type Comment, type Exam } from "@/areas/exams/shared/types"
import {
  type ExamChanges,
  examChangesSchema,
} from "@/areas/exams/table/schemas"
import { requirePermission } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"
import { type ActionResult } from "@/types/action-result"

export async function getExamsByAcademicYear(
  academicYear: string,
): Promise<Exam[]> {
  await requirePermission(Permission.ADMIN)
  const exams = await prisma.exam.findMany({
    where: { academic_year_id: academicYear },
    include: { _count: { select: { comments: true } } },
  })
  // Number of comments, for the badge of the comments icon
  return exams.map(({ _count, ...exam }) => ({
    ...exam,
    comments_count: _count.comments,
  })) as unknown as Exam[]
}

// Saves the fields changed in the exams table
export async function updateExam(
  examId: string,
  changes: ExamChanges,
): Promise<ActionResult> {
  await requirePermission(Permission.ADMIN)
  const parsed = examChangesSchema.safeParse(changes)
  if (!parsed.success) {
    return { success: false, error: parsed.error.issues[0].message }
  }

  const { exam_date, ...fields } = parsed.data
  await prisma.exam.update({
    where: { id: Number(examId) },
    data: {
      ...fields,
      ...(exam_date !== undefined && {
        exam_date: exam_date ? new Date(exam_date) : null,
      }),
    },
  })
  return { success: true }
}

export async function deleteExam(examId: string) {
  await requirePermission(Permission.ADMIN)
  await prisma.exam.delete({ where: { id: Number(examId) } })
}

// Comments
export async function getAllCommentsForExam(
  examId: string,
): Promise<Comment[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.comments.findMany({
    where: { exam_id: Number(examId) },
    orderBy: { created_at: "desc" },
  })) as unknown as Comment[]
}

export async function insertComment(
  examId: number,
  content: string,
): Promise<number> {
  const user = await requirePermission(Permission.ADMIN)
  const created = await prisma.comments.create({
    data: {
      exam_id: examId,
      content,
      registered_by: {
        name: user.name ?? "",
        email: user.email ?? "",
        sciper: user.sciper,
      },
    },
  })
  return created.id
}

export async function deleteComment(comment: Comment): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const result = await prisma.comments.deleteMany({ where: { id: comment.id } })
  return result.count
}

export async function updateComment(
  comment: Pick<Comment, "id" | "content">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const result = await prisma.comments.updateMany({
    where: { id: comment.id },
    data: { content: comment.content },
  })
  return result.count
}
