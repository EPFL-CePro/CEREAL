import { PrismaMariaDb } from "@prisma/adapter-mariadb"

import { PrismaClient } from "@/app/generated/prisma/client"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

function createPrismaClient() {
  const adapter = new PrismaMariaDb({
    host: process.env.MYSQL_HOST,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    connectionLimit: 5,
    connectTimeout: 5000,
    idleTimeout: 300,
    // MySQL 8+ (caching_sha2_password): after a DB restart its auth cache is empty and a
    // non-TLS login needs the server RSA key, otherwise every connection fails
    allowPublicKeyRetrieval: true,
  })
  return new PrismaClient({ adapter })
}

export const prisma = globalForPrisma.prisma || createPrismaClient()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
