"use server"
// TODO - Move the reads only used by pages to server/queries.ts (import "server-only")

import {
  type Exam,
  type ExamStatus,
  type ExamType,
  type Service,
  type ServiceLevel,
} from "@/areas/exams/shared/types"
import { requirePermission, requireUser } from "@/lib/auth/require-permission"
import { Permission } from "@/lib/auth/route-access"
import { prisma } from "@/lib/prisma"

// No permission check on purpose: reference data used by the teachers form too (every logged-in user).
export async function getAllServices(): Promise<Service[]> {
  await requireUser()
  return (await prisma.service.findMany()) as Service[]
}

export async function insertService(
  service: Omit<Service, "id">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.service.create({
    data: { code: service.code, description: service.description },
  })
  return created.id
}

export async function deleteService(service: Service): Promise<void> {
  await requirePermission(Permission.ADMIN)
  await prisma.service.delete({ where: { id: service.id } })
}

export async function insertServiceLevel(
  serviceLevel: Omit<ServiceLevel, "id">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.service_level.create({
    data: { code: serviceLevel.code, name: serviceLevel.name },
  })
  return created.id
}

export async function deleteServiceLevel(
  serviceLevel: ServiceLevel,
): Promise<void> {
  await requirePermission(Permission.ADMIN)
  await prisma.service_level.delete({ where: { id: serviceLevel.id } })
}

export async function insertExamStatus(
  examStatus: Omit<ExamStatus, "id">,
): Promise<number> {
  await requirePermission(Permission.ADMIN)
  const created = await prisma.exam_status.create({
    data: { code: examStatus.code, name: examStatus.name },
  })
  return created.id
}

export async function deleteExamStatus(examStatus: ExamStatus): Promise<void> {
  await requirePermission(Permission.ADMIN)
  await prisma.exam_status.delete({ where: { id: examStatus.id } })
}

// No permission check on purpose: reference data used by the teachers form too (every logged-in user).
export async function getAllExamTypes(): Promise<ExamType[]> {
  await requireUser()
  return (await prisma.exam_type.findMany()) as ExamType[]
}

export async function getAcademicYearsFromExams(): Promise<string[]> {
  await requirePermission(Permission.ADMIN)
  const rows = await prisma.exam.findMany({
    where: { NOT: [{ academic_year_id: null }, { academic_year_id: "" }] },
    select: { academic_year_id: true },
    distinct: ["academic_year_id"],
    orderBy: { academic_year_id: "asc" },
  })
  return rows.map((row) => row.academic_year_id as string)
}

// No permission check on purpose: reference data used by the teachers form (every logged-in user).
export async function getServiceById(serviceId: string): Promise<Service[]> {
  await requireUser()
  return (await prisma.service.findMany({
    where: { id: Number(serviceId) },
  })) as Service[]
}

export async function getAllExams(): Promise<Exam[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.exam.findMany()) as unknown as Exam[]
}

export async function getAllServiceLevels(): Promise<ServiceLevel[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.service_level.findMany()) as ServiceLevel[]
}

export async function getAllExamStatus(): Promise<ExamStatus[]> {
  await requirePermission(Permission.ADMIN)
  return (await prisma.exam_status.findMany()) as ExamStatus[]
}
