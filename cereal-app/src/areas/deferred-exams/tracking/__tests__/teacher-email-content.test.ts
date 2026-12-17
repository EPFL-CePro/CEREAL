import { describe, expect, it } from "vitest"

import { type AccommodationDisplay } from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  NO_STUDENT_MESSAGES,
  STUDENTS_LIST_MESSAGES,
  buildStudentsAttachment,
  buildStudentsCsv,
  formatDottedDate,
  formatStudentsSummary,
  getStudentsCsvFilename,
  getSubmissionDeadline,
} from "@/areas/deferred-exams/tracking/utils/teacher-email-content"
import { type SacStatus } from "@/areas/deferred-exams/shared/types/sac-status"

const BOM = "\uFEFF"

const NO_ACCOMMODATIONS: AccommodationDisplay = {
  status: "reviewed",
  source: "bo",
  extraTimePercent: null,
  breaksCapPercent: null,
  tablet: false,
  badges: [],
}

function student(
  sciper: number,
  firstName: string,
  lastName: string,
  status: SacStatus = "accepted",
  accommodations: AccommodationDisplay = NO_ACCOMMODATIONS,
) {
  return {
    sciper,
    first_name: firstName,
    last_name: lastName,
    sac_status: status,
    accommodations,
  }
}

describe("buildStudentsCsv", () => {
  it("lists the accepted students sorted by last name", () => {
    const csv = buildStudentsCsv([
      student(222222, "Alan", "Turing"),
      student(111111, "Ada", "Lovelace"),
    ])

    expect(csv).toBe(
      `${BOM}SCIPER,FIRSTNAME,LASTNAME\r\n111111,Ada,Lovelace\r\n222222,Alan,Turing\r\n`,
    )
  })

  it("puts the students with accommodations first, without saying which ones", () => {
    const csv = buildStudentsCsv([
      student(111111, "Ada", "Lovelace"),
      student(222222, "Alan", "Turing", "accepted", {
        status: "reviewed",
        source: "sae",
        extraTimePercent: 33.33,
        breaksCapPercent: null,
        tablet: true,
        badges: ["+33%", "Tablet"],
      }),
      student(333333, "Grace", "Hopper"),
      student(444444, "Zoe", "Zimmer", "accepted", { status: "to_review" }),
    ])

    expect(csv).toBe(
      `${BOM}SCIPER,FIRSTNAME,LASTNAME\r\n` +
        "222222,Alan,Turing\r\n" +
        "444444,Zoe,Zimmer\r\n" +
        "333333,Grace,Hopper\r\n" +
        "111111,Ada,Lovelace\r\n",
    )
  })

  it("leaves out the students who are not accepted", () => {
    const csv = buildStudentsCsv([
      student(111111, "Ada", "Lovelace"),
      student(222222, "Alan", "Turing", "not_accepted"),
    ])

    expect(csv).toBe(
      `${BOM}SCIPER,FIRSTNAME,LASTNAME\r\n111111,Ada,Lovelace\r\n`,
    )
  })

  it("quotes the fields containing a comma or a quote", () => {
    const csv = buildStudentsCsv([student(111111, 'Jo "J"', "Doe, Jr")])

    expect(csv).toBe(
      `${BOM}SCIPER,FIRSTNAME,LASTNAME\r\n111111,"Jo ""J""","Doe, Jr"\r\n`,
    )
  })

  it("keeps the accented names", () => {
    const csv = buildStudentsCsv([student(111111, "Hélène", "Müller")])

    expect(csv).toContain("111111,Hélène,Müller")
  })
})

describe("getStudentsCsvFilename", () => {
  it("names the file after the exam code and date", () => {
    // A DATE column is read by Prisma as midnight UTC
    const date = new Date("2026-07-06T00:00:00.000Z")

    expect(getStudentsCsvFilename("CS-101", date)).toBe(
      "CS-101_2026-07-06_students.csv",
    )
    expect(getStudentsCsvFilename("MATH 101/a", date)).toBe(
      "MATH_101_a_2026-07-06_students.csv",
    )
  })
})

describe("buildStudentsAttachment", () => {
  const date = new Date("2026-07-06T00:00:00.000Z")

  it("attaches the CSV file of the accepted students", () => {
    const registrations = [student(111111, "Ada", "Lovelace")]

    expect(buildStudentsAttachment("CS-101", date, registrations)).toEqual({
      filename: "CS-101_2026-07-06_students.csv",
      content: buildStudentsCsv(registrations),
      contentType: "text/csv; charset=utf-8",
    })
  })

  it("attaches nothing when no student is accepted", () => {
    const refused = [student(111111, "Ada", "Lovelace", "not_accepted")]

    expect(buildStudentsAttachment("CS-101", date, [])).toBeNull()
    expect(buildStudentsAttachment("CS-101", date, refused)).toBeNull()
  })
})

describe("formatStudentsSummary", () => {
  it("says in French and English that the list is attached", () => {
    expect(
      formatStudentsSummary([
        student(111111, "Ada", "Lovelace"),
        student(333333, "Grace", "Hopper", "not_accepted"),
      ]),
    ).toEqual(STUDENTS_LIST_MESSAGES)
  })

  it("says that nobody is registered when no student is accepted", () => {
    expect(formatStudentsSummary([])).toEqual(NO_STUDENT_MESSAGES)
    expect(
      formatStudentsSummary([student(1, "Ada", "Lovelace", "not_accepted")]),
    ).toEqual(NO_STUDENT_MESSAGES)
  })
})

describe("getSubmissionDeadline", () => {
  it("is 7 calendar days before the exam, weekends included", () => {
    // Monday 2026-07-06 -> Monday 2026-06-29
    expect(
      formatDottedDate(
        getSubmissionDeadline(new Date("2026-07-06T00:00:00.000Z")),
      ),
    ).toBe("29.06.2026")
  })

  it("goes back across a month and a year", () => {
    expect(
      formatDottedDate(
        getSubmissionDeadline(new Date("2027-01-03T00:00:00.000Z")),
      ),
    ).toBe("27.12.2026")
  })

  it("is not shifted by a change of time", () => {
    // Switch to summer time on 2027-03-28
    expect(
      formatDottedDate(
        getSubmissionDeadline(new Date("2027-04-01T00:00:00.000Z")),
      ),
    ).toBe("25.03.2027")
  })
})

describe("formatDottedDate", () => {
  it("formats the date as DD.MM.YYYY", () => {
    expect(formatDottedDate(new Date(2027, 6, 10))).toBe("10.07.2027")
  })
})
