import "server-only"
import pino from "pino"

// One JSON line per log, LOG_LEVEL=debug to see more
export const logger = pino({
  level: process.env.LOG_LEVEL ?? "info",
  base: { env: process.env.CEREAL_ENV },
})
