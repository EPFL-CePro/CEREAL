import { prisma } from "@/lib/prisma"

import { examStatuses } from "./data/exam-statuses"
import { examTypes } from "./data/exam-types"
import { serviceLevels } from "./data/service-levels"
import { services } from "./data/services"

import type { Prisma } from "@/generated/prisma/client"

if (process.env.NODE_ENV === "production") {
  console.error("The seed only runs in development (NODE_ENV=production).")
  process.exit(1)
}

// Upserts every row by id, in one transaction per table
function upsertAll<T extends { id: number }>(
  rows: readonly T[],
  upsert: (id: number, data: Omit<T, "id">) => Prisma.PrismaPromise<unknown>,
) {
  return prisma.$transaction(rows.map(({ id, ...data }) => upsert(id, data)))
}

async function main() {
  try {
    await upsertAll(examTypes, (id, data) =>
      prisma.exam_type.upsert({
        where: { id },
        update: data,
        create: { id, ...data },
      }),
    )
    await upsertAll(examStatuses, (id, data) =>
      prisma.exam_status.upsert({
        where: { id },
        update: data,
        create: { id, ...data },
      }),
    )
    await upsertAll(services, (id, data) =>
      prisma.service.upsert({
        where: { id },
        update: data,
        create: { id, ...data },
      }),
    )
    await upsertAll(serviceLevels, (id, data) =>
      prisma.service_level.upsert({
        where: { id },
        update: data,
        create: { id, ...data },
      }),
    )
    console.warn("Seed done.")
  } catch (error) {
    console.error(error)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

void main()
