import { describe, expect, it } from "vitest"

import {
  fromDatabaseDateTime,
  parseDateOnly,
  toDatabaseDateTime,
} from "@/app/lib/dates/date-time"

// Tests run in Europe/Zurich (see vitest.config): local time is UTC+1 in winter, UTC+2 in summer

describe("toDatabaseDateTime", () => {
  it("stores the local wall-clock time as UTC", () => {
    // 09:30 in Zurich (winter) is stored as 09:30 UTC, like every DATETIME read by Prisma
    expect(toDatabaseDateTime(new Date(2026, 11, 8, 9, 30)).toISOString()).toBe(
      "2026-12-08T09:30:00.000Z",
    )
  })

  it("keeps the wall-clock time in summer time", () => {
    expect(toDatabaseDateTime(new Date(2026, 6, 1, 8, 0)).toISOString()).toBe(
      "2026-07-01T08:00:00.000Z",
    )
  })

  it("is the inverse of fromDatabaseDateTime", () => {
    const local = new Date(2026, 11, 8, 17, 45, 12)

    expect(fromDatabaseDateTime(toDatabaseDateTime(local))).toEqual(local)
  })
})

describe("parseDateOnly", () => {
  it("keeps the day in summer time", () => {
    // new Date("2026-07-01") would be midnight UTC, i.e. 02:00 in Zurich
    const date = parseDateOnly("2026-07-01")

    expect([date.getFullYear(), date.getMonth(), date.getDate()]).toEqual([
      2026, 6, 1,
    ])
    expect(date.getHours()).toBe(0)
  })
})
