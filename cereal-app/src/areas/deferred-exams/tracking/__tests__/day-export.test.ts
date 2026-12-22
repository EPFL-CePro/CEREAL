import { describe, expect, it } from "vitest"

import {
  type DeferredExamSlot,
  type DeferredSessionDaySlot,
} from "@/areas/deferred-exams/shared/types/deferred-session"
import { type SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"
import { type AccommodationDisplay } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  getDayExportCells,
  getDayExportFilename,
  getDayExportRows,
  getDayExportTimeWarnings,
} from "@/areas/deferred-exams/tracking/utils/day-export"
import { toCsv } from "@/lib/files/csv"

const BOM = "﻿"
const HEADER =
  "PLACE,ROOM,EMAIL,SCIPER,FIRSTNAME,LASTNAME,COURSE_CODE,COURSE_NAME,DATE,AM/PM,START,END,EXTRA_TIME,BREAKS,TABLET"

const DATE = new Date("2026-07-06T00:00:00.000Z")

// The cells as a CSV file, easier to read
const toDayCsv = (
  rows: ReturnType<typeof getDayExportRows>,
  emails: Map<number, string>,
) => toCsv(getDayExportCells(rows, emails, DATE))

const NO_ACCOMMODATIONS: AccommodationDisplay = {
  status: "reviewed",
  source: "bo",
  extraTimePercent: null,
  breaksCapPercent: null,
  tablet: false,
  badges: [],
}

// Hours of the day: extra time after the exam in both slots
const MORNING: DeferredSessionDaySlot = {
  slot: "morning",
  start_time: "08:00",
  end_time: "12:00",
  extra_time_placement: "after",
}
const AFTERNOON: DeferredSessionDaySlot = {
  slot: "afternoon",
  start_time: "13:15",
  end_time: "17:15",
  extra_time_placement: "after",
}
const HOURS = [MORNING, AFTERNOON]

// Ordinary exam of 2 hours
function student(
  sciper: number,
  firstName: string,
  lastName: string,
  status: SacStatus = "accepted",
  accommodations: AccommodationDisplay = NO_ACCOMMODATIONS,
) {
  return {
    id: sciper,
    sciper,
    exam_start_time: "09:15" as string | null,
    exam_end_time: "11:15" as string | null,
    first_name: firstName,
    last_name: lastName,
    sac_status: status,
    accommodations,
  }
}

function exam(
  code: string,
  slot: DeferredExamSlot,
  registrations: ReturnType<typeof student>[],
) {
  return { exam_code: code, exam_name: `${code} name`, slot, registrations }
}

const ada = student(111111, "Ada", "Lovelace")
const alan = student(222222, "Alan", "Turing")
const grace = student(333333, "Grace", "Hopper")

const day = [
  exam("MATH-101", "afternoon", [alan]),
  exam("CS-200", "morning", [alan, ada]),
  exam("CS-100", "morning", [grace]),
]

const summarize = (rows: ReturnType<typeof getDayExportRows>) =>
  rows.map((row) => `${row.slot} ${row.exam_code} ${row.last_name}`)

describe("getDayExportRows", () => {
  it("sorts the rows by slot, exam code, then name", () => {
    expect(summarize(getDayExportRows(day, "both", HOURS))).toEqual([
      "morning CS-100 Hopper",
      "morning CS-200 Lovelace",
      "morning CS-200 Turing",
      "afternoon MATH-101 Turing",
    ])
  })

  it("keeps only the exams of the morning", () => {
    expect(summarize(getDayExportRows(day, "morning", HOURS))).toEqual([
      "morning CS-100 Hopper",
      "morning CS-200 Lovelace",
      "morning CS-200 Turing",
    ])
  })

  it("keeps only the exams of the afternoon", () => {
    expect(summarize(getDayExportRows(day, "afternoon", HOURS))).toEqual([
      "afternoon MATH-101 Turing",
    ])
  })

  it("keeps only the accepted registrations", () => {
    const rows = getDayExportRows(
      [
        exam("CS-100", "morning", [
          ada,
          student(222222, "Alan", "Turing", "not_treated"),
          student(333333, "Grace", "Hopper", "on_hold"),
          student(444444, "Linus", "Torvalds", "not_accepted"),
        ]),
      ],
      "both",
      HOURS,
    )

    expect(summarize(rows)).toEqual(["morning CS-100 Lovelace"])
  })

  it("gives a row for each time an exam is planned", () => {
    const rows = getDayExportRows(
      [exam("CS-100", "morning", [ada]), exam("CS-100", "afternoon", [ada])],
      "both",
      HOURS,
    )

    expect(summarize(rows)).toEqual([
      "morning CS-100 Lovelace",
      "afternoon CS-100 Lovelace",
    ])
  })

  it("is empty when no student is accepted in the slot", () => {
    expect(getDayExportRows(day.slice(0, 1), "morning", HOURS)).toEqual([])
  })
})

describe("getDayExportCells", () => {
  it("writes the rows with the date of the exam, and empty PLACE and ROOM columns", () => {
    const rows = getDayExportRows(day, "both", HOURS)
    const emails = new Map([
      [111111, "ada.lovelace@epfl.ch"],
      [222222, "alan.turing@epfl.ch"],
      [333333, "grace.hopper@epfl.ch"],
    ])

    expect(toDayCsv(rows, emails)).toBe(
      `${BOM}${HEADER}\r\n` +
        ",,grace.hopper@epfl.ch,333333,Grace,Hopper,CS-100,CS-100 name,06.07.2026,AM,08:00,10:00,,,\r\n" +
        ",,ada.lovelace@epfl.ch,111111,Ada,Lovelace,CS-200,CS-200 name,06.07.2026,AM,08:00,10:00,,,\r\n" +
        ",,alan.turing@epfl.ch,222222,Alan,Turing,CS-200,CS-200 name,06.07.2026,AM,08:00,10:00,,,\r\n" +
        ",,alan.turing@epfl.ch,222222,Alan,Turing,MATH-101,MATH-101 name,06.07.2026,PM,13:15,15:15,,,\r\n",
    )
  })

  it("leaves the email empty when it was not found", () => {
    const rows = getDayExportRows(
      [exam("CS-100", "morning", [ada])],
      "both",
      HOURS,
    )

    expect(toDayCsv(rows, new Map())).toBe(
      `${BOM}${HEADER}\r\n,,,111111,Ada,Lovelace,CS-100,CS-100 name,06.07.2026,AM,08:00,10:00,,,\r\n`,
    )
  })

  it("quotes the course names containing a comma", () => {
    const rows = getDayExportRows(
      [
        {
          ...exam("CS-100", "morning", [ada]),
          exam_name: "Analysis I, part 2",
        },
      ],
      "both",
      HOURS,
    )

    expect(toDayCsv(rows, new Map())).toBe(
      `${BOM}${HEADER}\r\n,,,111111,Ada,Lovelace,CS-100,"Analysis I, part 2",06.07.2026,AM,08:00,10:00,,,\r\n`,
    )
  })
})

describe("accommodations", () => {
  const thirdTime = student(444444, "Zoe", "Zimmer", "accepted", {
    status: "reviewed",
    source: "bo",
    extraTimePercent: 33.33,
    breaksCapPercent: 20,
    tablet: true,
    badges: ["+33%", "Breaks ≤20%", "Tablet"],
  })
  const toReview = student(555555, "Yan", "Young", "accepted", {
    status: "to_review",
  })

  it("puts the students with accommodations first in the whole file", () => {
    const rows = getDayExportRows(
      [
        exam("CS-100", "morning", [grace]),
        exam("MATH-101", "afternoon", [thirdTime, alan]),
        exam("PHYS-101", "afternoon", [toReview]),
      ],
      "both",
      HOURS,
    )

    expect(summarize(rows)).toEqual([
      "afternoon MATH-101 Zimmer",
      "afternoon PHYS-101 Young",
      "morning CS-100 Hopper",
      "afternoon MATH-101 Turing",
    ])
  })

  it("writes the exact percents, the tablet and the accommodations to review", () => {
    const rows = getDayExportRows(
      [exam("CS-100", "morning", [thirdTime, toReview])],
      "both",
      HOURS,
    )

    expect(toDayCsv(rows, new Map())).toBe(
      `${BOM}${HEADER}\r\n` +
        ",,,555555,Yan,Young,CS-100,CS-100 name,06.07.2026,AM,TO REVIEW,TO REVIEW,TO REVIEW,TO REVIEW,TO REVIEW\r\n" +
        ",,,444444,Zoe,Zimmer,CS-100,CS-100 name,06.07.2026,AM,08:00,10:40,33.33%,20%,Yes\r\n",
    )
  })
})

describe("times", () => {
  const thirdTime = student(444444, "Zoe", "Zimmer", "accepted", {
    status: "reviewed",
    source: "sae",
    extraTimePercent: 33.33,
    breaksCapPercent: null,
    tablet: false,
    badges: ["+33%"],
  })
  const before: DeferredSessionDaySlot = {
    ...MORNING,
    extra_time_placement: "before",
  }

  it("computes the times on the accepted students of each exam", () => {
    // Grace is not accepted: her extra time does not move the others
    const graceToReview = student(333333, "Grace", "Hopper", "not_treated", {
      status: "to_review",
    })
    const rows = getDayExportRows(
      [
        exam("CS-100", "morning", [ada, thirdTime, graceToReview]),
        exam("CS-200", "morning", [alan]),
      ],
      "both",
      [before],
    )

    expect(rows.map((row) => [row.last_name, row.exam_code, row.time])).toEqual(
      [
        [
          "Zimmer",
          "CS-100",
          {
            status: "scheduled",
            start: "08:00",
            end: "10:40",
            exceedsSlotEnd: false,
          },
        ],
        [
          "Lovelace",
          "CS-100",
          {
            status: "scheduled",
            start: "08:40",
            end: "10:40",
            exceedsSlotEnd: false,
          },
        ],
        [
          "Turing",
          "CS-200",
          {
            status: "scheduled",
            start: "08:00",
            end: "10:00",
            exceedsSlotEnd: false,
          },
        ],
      ],
    )
  })

  it("uses the hours of the slot of each exam", () => {
    const rows = getDayExportRows(
      [exam("CS-100", "morning", [ada]), exam("CS-100", "afternoon", [ada])],
      "both",
      HOURS,
    )

    expect(rows.map((row) => row.time)).toEqual([
      {
        status: "scheduled",
        start: "08:00",
        end: "10:00",
        exceedsSlotEnd: false,
      },
      {
        status: "scheduled",
        start: "13:15",
        end: "15:15",
        exceedsSlotEnd: false,
      },
    ])
  })

  it("writes why the times are not given", () => {
    const unknownTimes = {
      ...student(666666, "Xavier", "Xu"),
      exam_start_time: null,
      exam_end_time: null,
    }
    const rows = getDayExportRows(
      [
        exam("CS-100", "morning", [unknownTimes]),
        exam("MATH-101", "afternoon", [alan]),
      ],
      "both",
      [MORNING],
    )

    expect(toDayCsv(rows, new Map())).toBe(
      `${BOM}${HEADER}\r\n` +
        ",,,666666,Xavier,Xu,CS-100,CS-100 name,06.07.2026,AM,UNKNOWN DURATION,UNKNOWN DURATION,,,\r\n" +
        ",,,222222,Alan,Turing,MATH-101,MATH-101 name,06.07.2026,PM,,,,,\r\n",
    )
  })
})

describe("getDayExportTimeWarnings", () => {
  const withTime = (
    name: string,
    slot: DeferredExamSlot,
    time: ReturnType<typeof getDayExportRows>[number]["time"],
  ) => ({
    sciper: 1,
    first_name: name,
    last_name: "Test",
    exam_code: "CS-100",
    exam_name: "CS-100 name",
    slot,
    accommodations: NO_ACCOMMODATIONS,
    time,
  })
  const ok = {
    status: "scheduled",
    start: "08:00",
    end: "10:00",
    exceedsSlotEnd: false,
  } as const

  it("gives no warning when every time is given within the slot", () => {
    expect(getDayExportTimeWarnings([withTime("Ada", "morning", ok)])).toEqual(
      [],
    )
  })

  it("gives one warning for each kind of problem", () => {
    expect(
      getDayExportTimeWarnings([
        withTime("A", "afternoon", { status: "no_schedule" }),
        withTime("B", "morning", { status: "no_schedule" }),
        withTime("C", "morning", { status: "to_review" }),
        withTime("D", "morning", { status: "to_review" }),
        withTime("E", "morning", { status: "unknown_duration" }),
        withTime("F", "morning", { ...ok, end: "12:30", exceedsSlotEnd: true }),
        withTime("G", "morning", { ...ok, end: "12:10", exceedsSlotEnd: true }),
        withTime("H", "morning", ok),
      ]),
    ).toEqual([
      "The hours of the morning and the afternoon are not set for this day: START and END are empty.",
      'START and END are "TO REVIEW" for 2 students: the SAE must review the accommodations of their exam.',
      'START and END are "UNKNOWN DURATION" for 1 student: the times of their ordinary exam are unknown.',
      "2 students end after the end of the slot: F Test (CS-100, 12:30), G Test (CS-100, 12:10).",
    ])
  })

  it("names the only slot without hours", () => {
    expect(
      getDayExportTimeWarnings([
        withTime("A", "afternoon", { status: "no_schedule" }),
      ]),
    ).toEqual([
      "The hours of the afternoon are not set for this day: START and END are empty.",
    ])
  })

  it("speaks of one student ending late", () => {
    expect(
      getDayExportTimeWarnings([
        withTime("F", "morning", { ...ok, end: "12:30", exceedsSlotEnd: true }),
      ]),
    ).toEqual([
      "1 student ends after the end of the slot: F Test (CS-100, 12:30).",
    ])
  })
})

describe("getDayExportFilename", () => {
  it("names the file after the day and the slots", () => {
    expect(getDayExportFilename(DATE, "morning")).toBe("deferred_2026-07-06_AM")
    expect(getDayExportFilename(DATE, "afternoon")).toBe(
      "deferred_2026-07-06_PM",
    )
    expect(getDayExportFilename(DATE, "both")).toBe("deferred_2026-07-06_AM-PM")
  })
})
