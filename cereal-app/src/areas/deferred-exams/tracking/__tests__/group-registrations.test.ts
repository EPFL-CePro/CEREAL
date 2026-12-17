import { describe, expect, it } from "vitest"

import { NO_ACCOMMODATIONS } from "@/areas/deferred-exams/shared/utils/commission-decision"
import { groupRegistrationsBySession } from "@/areas/deferred-exams/tracking/utils/group-registrations"
import {
  type DeferredExamSlot,
  type DeferredSession,
  type DeferredSessionDaySlot,
  type DeferredSessionExam,
} from "@/areas/deferred-exams/shared/types/deferred-session"
import {
  type RegistrationToTrack,
  type TeacherEmailSent,
} from "@/areas/deferred-exams/tracking/types"
import { type SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"

function exam(
  id: number,
  code: string,
  slot: DeferredExamSlot = "morning",
): DeferredSessionExam {
  return {
    id,
    day_id: 0,
    session_id: 1,
    exam_code: code,
    exam_name: `Exam ${code}`,
    teachers: [],
    slot,
  }
}

function session(
  days: {
    id: number
    date: string
    exams: DeferredSessionExam[]
    slots?: DeferredSessionDaySlot[]
  }[],
): DeferredSession {
  return {
    id: 1,
    name: "Winter 2027",
    is_active: true,
    created_at: new Date("2026-11-01"),
    days: days.map((day) => ({
      id: day.id,
      session_id: 1,
      date: new Date(day.date),
      slots: day.slots ?? [],
      exams: day.exams,
    })),
  }
}

const NOT_REVIEWED = {
  reviewedAt: null,
  extraTimePercent: null,
  breaksCapPercent: null,
}

function registration(
  id: number,
  code: string,
  status: SacStatus,
  lastName = `Student${id}`,
  accommodationInput: RegistrationToTrack["accommodationInput"] = {
    analysis: { status: "known", accommodations: NO_ACCOMMODATIONS },
    saeDecision: NOT_REVIEWED,
    tabletRequested: null,
  },
): RegistrationToTrack {
  return {
    id,
    exam_code: code,
    exam_name: `Exam ${code}`,
    exam_date: new Date("2026-06-20"),
    exam_start_time: "09:15",
    exam_end_time: "11:15",
    sac_status: status,
    sciper: 100000 + id,
    first_name: "Alex",
    last_name: lastName,
    accommodationInput,
  }
}

// Most tests don't care about registration deadlines
function group(
  deferredSession: DeferredSession,
  registrations: RegistrationToTrack[],
  ordinaryExamDates = new Map<string, string>(),
  now = new Date("2026-06-25T10:00:00Z"),
  teacherEmails = new Map<number, TeacherEmailSent>(),
) {
  return groupRegistrationsBySession(
    deferredSession,
    registrations,
    ordinaryExamDates,
    teacherEmails,
    now,
  )
}

describe("groupRegistrationsBySession", () => {
  it("keeps the hours of each day and the times of the ordinary exams", () => {
    const morning: DeferredSessionDaySlot = {
      slot: "morning",
      start_time: "08:00",
      end_time: "12:00",
      extra_time_placement: "before",
    }
    const result = group(
      session([
        {
          id: 1,
          date: "2027-01-14",
          exams: [exam(1, "CS-101")],
          slots: [morning],
        },
        { id: 2, date: "2027-01-15", exams: [] },
      ]),
      [registration(1, "CS-101", "accepted")],
    )

    expect(result.days[0].slots).toEqual([morning])
    expect(result.days[1].slots).toEqual([])
    const [tracked] = result.days[0].exams[0].registrations
    expect(tracked.exam_start_time).toBe("09:15")
    expect(tracked.exam_end_time).toBe("11:15")
  })

  it("puts registrations under the exam with the same code", () => {
    const result = group(
      session([
        {
          id: 1,
          date: "2027-01-14",
          exams: [exam(1, "CS-101"), exam(2, "MATH-201")],
        },
      ]),
      [
        registration(1, "CS-101", "accepted"),
        registration(2, "MATH-201", "accepted"),
      ],
    )

    const [cs, math] = result.days[0].exams
    expect(cs.registrations.map((r) => r.id)).toEqual([1])
    expect(math.registrations.map((r) => r.id)).toEqual([2])
  })

  it("shows the students of an exam planned twice under both days", () => {
    const result = group(
      session([
        { id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] },
        { id: 2, date: "2027-01-15", exams: [exam(2, "CS-101")] },
      ]),
      [registration(1, "CS-101", "accepted")],
    )

    expect(result.days[0].exams[0].registrations.map((r) => r.id)).toEqual([1])
    expect(result.days[1].exams[0].registrations.map((r) => r.id)).toEqual([1])
  })

  it("hides refused registrations", () => {
    const result = group(
      session([{ id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] }]),
      [
        registration(1, "CS-101", "not_accepted"),
        registration(2, "PHYS-101", "not_accepted"),
      ],
    )

    expect(result.days[0].exams[0].registrations).toEqual([])
    expect(result.unmatched).toEqual([])
  })

  it("counts on hold registrations with the not yet treated ones", () => {
    const result = group(
      session([
        {
          id: 1,
          date: "2027-01-14",
          exams: [exam(1, "CS-101"), exam(2, "MATH-201")],
        },
      ]),
      [
        registration(1, "CS-101", "accepted"),
        registration(2, "CS-101", "not_treated"),
        registration(3, "CS-101", "on_hold"),
        registration(4, "MATH-201", "accepted"),
      ],
    )

    expect(result.days[0].exams[0].counts).toEqual({
      accepted: 1,
      notTreated: 2,
    })
    expect(result.days[0].counts).toEqual({ accepted: 2, notTreated: 2 })
  })

  it("lists registrations to an exam that is not in the session", () => {
    const result = group(
      session([{ id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] }]),
      [
        registration(1, "CS-101", "accepted"),
        registration(2, "PHYS-101", "not_treated"),
      ],
    )

    expect(result.unmatched.map((r) => r.id)).toEqual([2])
  })

  it("keeps an exam without any registration", () => {
    const result = group(
      session([{ id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] }]),
      [],
    )

    expect(result.days[0].exams[0].registrations).toEqual([])
    expect(result.days[0].counts).toEqual({ accepted: 0, notTreated: 0 })
  })

  it("sorts days by date, exams by slot and students by name", () => {
    const result = group(
      session([
        { id: 2, date: "2027-01-15", exams: [] },
        {
          id: 1,
          date: "2027-01-14",
          exams: [
            exam(1, "CS-101", "afternoon"),
            exam(2, "MATH-201", "morning"),
          ],
        },
      ]),
      [
        registration(1, "CS-101", "accepted", "Zimmer"),
        registration(2, "CS-101", "accepted", "Albert"),
      ],
    )

    expect(result.days.map((d) => d.id)).toEqual([1, 2])
    expect(result.days[0].exams.map((e) => e.exam_code)).toEqual([
      "MATH-201",
      "CS-101",
    ])
    expect(
      result.days[0].exams[1].registrations.map((r) => r.last_name),
    ).toEqual(["Albert", "Zimmer"])
  })

  it("tells whether registrations can still come for each exam", () => {
    const result = group(
      session([
        {
          id: 1,
          date: "2027-01-14",
          exams: [exam(1, "CS-101"), exam(2, "MATH-201"), exam(3, "PHYS-101")],
        },
      ]),
      [],
      // Thursday 2026-06-25: CS-101 (Monday 22nd) is open until Thursday 25th,
      // MATH-201 (Friday 19th) was open until Wednesday 24th, PHYS-101 is not in the BO file
      new Map([
        ["CS-101", "2026-06-22T00:00:00.000Z"],
        ["MATH-201", "2026-06-19T00:00:00.000Z"],
      ]),
    )

    expect(result.days[0].exams.map((e) => e.isRegistrationOpen)).toEqual([
      true,
      false,
      null,
    ])
    expect(result.days[0].exams.map((e) => e.registrationLastDay)).toEqual([
      "2026-06-25",
      "2026-06-24",
      null,
    ])
  })

  it("tells for each exam whether the email was sent to the teachers", () => {
    const sent = {
      sentAt: new Date("2026-06-26T09:00:00Z"),
      recipients: ["ada@epfl.ch"],
    }
    const result = group(
      session([
        // The same exam planned twice: each occurrence has its own email
        { id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] },
        { id: 2, date: "2027-01-15", exams: [exam(2, "CS-101")] },
      ]),
      [],
      undefined,
      undefined,
      new Map([[1, sent]]),
    )

    expect(result.days.map((day) => day.exams[0].teacherEmail)).toEqual([
      sent,
      null,
    ])
  })

  describe("accommodations", () => {
    const TABLET_UNTIL_JANUARY_14 = {
      analysis: {
        status: "known",
        accommodations: {
          ...NO_ACCOMMODATIONS,
          tablet: true,
          validUntil: "2027-01-14",
        },
      },
      saeDecision: NOT_REVIEWED,
      tabletRequested: true,
    } as const

    it("checks the rights against the date of each day where the exam is", () => {
      const result = group(
        session([
          { id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] },
          { id: 2, date: "2027-01-15", exams: [exam(2, "CS-101")] },
        ]),
        [
          registration(
            1,
            "CS-101",
            "accepted",
            "Student1",
            TABLET_UNTIL_JANUARY_14,
          ),
        ],
      )

      expect(result.days[0].exams[0].registrations[0].accommodations).toEqual({
        status: "reviewed",
        source: "bo",
        extraTimePercent: null,
        breaksCapPercent: null,
        tablet: true,
        badges: ["Tablet"],
      })
      expect(result.days[1].exams[0].registrations[0].accommodations).toEqual({
        status: "to_review",
      })
    })

    it("has no deferred exam date for the exams that are not in the session", () => {
      const result = group(
        session([{ id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] }]),
        [
          registration(
            1,
            "PHYS-101",
            "accepted",
            "Student1",
            TABLET_UNTIL_JANUARY_14,
          ),
        ],
      )

      expect(result.unmatched[0].accommodations).toEqual({
        status: "to_review",
      })
    })

    it("does not send the data of the analysis to the page", () => {
      const result = group(
        session([{ id: 1, date: "2027-01-14", exams: [exam(1, "CS-101")] }]),
        [registration(1, "CS-101", "accepted")],
      )

      expect(result.days[0].exams[0].registrations[0]).not.toHaveProperty(
        "accommodationInput",
      )
    })
  })
})
