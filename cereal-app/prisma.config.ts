import { defineConfig } from "prisma/config"

try {
  process.loadEnvFile()
} catch (error) {
  // No .env (Docker, CI): variables come from the environment
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error
}

const { MYSQL_HOST, MYSQL_USER, MYSQL_PASSWORD, MYSQL_DATABASE } = process.env

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed/seed.ts"
  },
  datasource: {
    url: `mysql://${encodeURIComponent(MYSQL_USER ?? "")}:${encodeURIComponent(MYSQL_PASSWORD ?? "")}@${MYSQL_HOST}:3306/${MYSQL_DATABASE}`,
  },
})
