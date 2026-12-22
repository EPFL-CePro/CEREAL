import { beforeEach, describe, expect, it, vi } from "vitest"

import { getActiveDeferredSessionTracking } from "@/areas/deferred-exams/shared/database"
import { type DeferredExamSlot } from "@/areas/deferred-exams/shared/types/deferred-session"
import { type SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"
import { exportDeferredSessionDay } from "@/areas/deferred-exams/tracking/day-export-actions"
import {
  type DeferredSessionTracking,
  type TrackedExam,
  type TrackedRegistration,
} from "@/areas/deferred-exams/tracking/types"
import { requirePermission } from "@/lib/auth/require-permission"
import { fetchMultiplePersonsBySciper } from "@/lib/epfl/epfl-api"
import { toCsv } from "@/lib/files/csv"

// Everything around the action is replaced: only its logic is tested
vi.mock("@/lib/auth/require-permission", () => ({
  requirePermission: vi.fn(),
}))
vi.mock("@/areas/deferred-exams/shared/database", () => ({
  getActiveDeferredSessionTracking: vi.fn(),
}))
vi.mock("@/lib/epfl/epfl-api", () => ({
  fetchMultiplePersonsBySciper: vi.fn(),
}))

const BOM = "﻿"
const HEADER =
  "PLACE,ROOM,EMAIL,SCIPER,FIRSTNAME,LASTNAME,COURSE_CODE,COURSE_NAME,DATE,AM/PM,START,END,EXTRA_TIME,BREAKS,TABLET"

function registration(
  sciper: number,
  firstName: string,
  lastName: string,
  status: SacStatus = "accepted",
): TrackedRegistration {
  return {
    id: sciper,
    exam_code: "CS-101",
    exam_name: "Programming",
    exam_date: new Date("2026-06-20"),
    exam_start_time: "09:15",
    exam_end_time: "11:15",
    sac_status: status,
    sciper,
    first_name: firstName,
    last_name: lastName,
    accommodations: {
      status: "reviewed",
      source: "bo",
      extraTimePercent: null,
      breaksCapPercent: null,
      tablet: false,
      badges: [],
    },
  }
}

function exam(
  id: number,
  code: string,
  slot: DeferredExamSlot,
  registrations: TrackedRegistration[],
): TrackedExam {
  return {
    id,
    day_id: 1,
    session_id: 1,
    exam_code: code,
    exam_name: `${code} name`,
    teachers: [],
    slot,
    registrations,
    counts: { accepted: 0, notTreated: 0 },
    isRegistrationOpen: false,
    registrationLastDay: "2026-06-23",
    teacherEmail: null,
  }
}

// Ada and Alan in the morning, Alan again in the afternoon
const tracking: DeferredSessionTracking = {
  id: 1,
  name: "Deferred exams - July 2026",
  days: [
    {
      id: 1,
      date: new Date("2026-07-06T00:00:00.000Z"),
      slots: [
        {
          slot: "morning",
          start_time: "08:00",
          end_time: "12:00",
          extra_time_placement: "after",
        },
        {
          slot: "afternoon",
          start_time: "13:15",
          end_time: "17:15",
          extra_time_placement: "after",
        },
      ],
      exams: [
        exam(7, "CS-101", "morning", [
          registration(111111, "Ada", "Lovelace"),
          registration(222222, "Alan", "Turing"),
          registration(333333, "Grace", "Hopper", "not_treated"),
        ]),
        exam(8, "MATH-101", "afternoon", [
          registration(222222, "Alan", "Turing"),
        ]),
      ],
      counts: { accepted: 0, notTreated: 0 },
    },
  ],
  unmatched: [],
}

beforeEach(() => {
  vi.clearAllMocks()
  vi.spyOn(console, "error").mockImplementation(() => {})
  vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(tracking)
  vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
    { id: "111111", email: "ada.lovelace@epfl.ch" },
    { id: "222222", email: "alan.turing@epfl.ch" },
  ] as never)
})

describe("exportDeferredSessionDay", () => {
  it("exports the accepted students of both slots with their email", async () => {
    const result = await exportDeferredSessionDay(1, "both")

    expect(requirePermission).toHaveBeenCalled()
    // Each student is fetched once, even with two exams
    expect(fetchMultiplePersonsBySciper).toHaveBeenCalledWith("111111,222222")
    expect(result).toMatchObject({
      success: true,
      file: { name: "deferred_2026-07-06_AM-PM" },
      warnings: [],
    })
    if (!result.success || !result.file) throw new Error("No file")
    expect(toCsv(result.file.cells)).toBe(
      `${BOM}${HEADER}\r\n` +
        ",,ada.lovelace@epfl.ch,111111,Ada,Lovelace,CS-101,CS-101 name,06.07.2026,AM,08:00,10:00,,,\r\n" +
        ",,alan.turing@epfl.ch,222222,Alan,Turing,CS-101,CS-101 name,06.07.2026,AM,08:00,10:00,,,\r\n" +
        ",,alan.turing@epfl.ch,222222,Alan,Turing,MATH-101,MATH-101 name,06.07.2026,PM,13:15,15:15,,,\r\n",
    )
  })

  it("exports only the chosen slot", async () => {
    const result = await exportDeferredSessionDay(1, "afternoon")

    expect(fetchMultiplePersonsBySciper).toHaveBeenCalledWith("222222")
    expect(result).toMatchObject({
      success: true,
      file: { name: "deferred_2026-07-06_PM" },
    })
    if (!result.success || !result.file) throw new Error("No file")
    expect(toCsv(result.file.cells)).not.toContain("CS-101")
  })

  it("gives no file when no student is accepted in the slot", async () => {
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue({
      ...tracking,
      days: [{ ...tracking.days[0], exams: [tracking.days[0].exams[1]] }],
    })

    const result = await exportDeferredSessionDay(1, "morning")

    expect(result).toEqual({ success: true, file: null, warnings: [] })
    expect(fetchMultiplePersonsBySciper).not.toHaveBeenCalled()
  })

  it("leaves the missing emails empty and warns about them", async () => {
    vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
      { id: "111111", email: "ada.lovelace@epfl.ch" },
    ] as never)

    const result = await exportDeferredSessionDay(1, "both")

    expect(result).toMatchObject({
      success: true,
      warnings: ["No email found for 1 student: their EMAIL cell is empty."],
    })
    if (!result.success || !result.file) throw new Error("No file")
    expect(toCsv(result.file.cells)).toContain(
      ",,,222222,Alan,Turing,MATH-101,MATH-101 name,06.07.2026,PM,13:15,15:15,,,",
    )
  })

  it("still exports when the emails cannot be fetched", async () => {
    vi.mocked(fetchMultiplePersonsBySciper).mockRejectedValue(
      new Error("EPFL API down"),
    )

    const result = await exportDeferredSessionDay(1, "both")

    expect(result).toMatchObject({
      success: true,
      warnings: [
        "The students' emails could not be fetched: the EMAIL column is empty.",
      ],
    })
    if (!result.success || !result.file) throw new Error("No file")
    expect(toCsv(result.file.cells)).toContain(
      ",,,111111,Ada,Lovelace,CS-101,CS-101 name,06.07.2026,AM,08:00,10:00,,,",
    )
  })

  it("warns about the times after the emails, and still exports", async () => {
    vi.mocked(fetchMultiplePersonsBySciper).mockResolvedValue([
      { id: "111111", email: "ada.lovelace@epfl.ch" },
    ] as never)
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue({
      ...tracking,
      days: [{ ...tracking.days[0], slots: [] }],
    })

    const result = await exportDeferredSessionDay(1, "both")

    expect(result).toMatchObject({
      success: true,
      warnings: [
        "No email found for 1 student: their EMAIL cell is empty.",
        "The hours of the morning and the afternoon are not set for this day: START and END are empty.",
      ],
    })
    if (!result.success || !result.file) throw new Error("No file")
    expect(toCsv(result.file.cells)).toContain(
      ",,ada.lovelace@epfl.ch,111111,Ada,Lovelace,CS-101,CS-101 name,06.07.2026,AM,,,,,",
    )
  })

  it("refuses a day that is not in the active session", async () => {
    const result = await exportDeferredSessionDay(99, "both")

    expect(result).toEqual({
      success: false,
      error: "This day is not part of the active deferred session.",
    })
  })

  it("refuses when there is no active session", async () => {
    vi.mocked(getActiveDeferredSessionTracking).mockResolvedValue(null)

    const result = await exportDeferredSessionDay(1, "both")

    expect(result).toMatchObject({ success: false })
  })

  it("refuses an unknown slot", async () => {
    const result = await exportDeferredSessionDay(1, "night" as never)

    expect(result).toEqual({ success: false, error: "Unknown slot." })
    expect(getActiveDeferredSessionTracking).not.toHaveBeenCalled()
  })
})
