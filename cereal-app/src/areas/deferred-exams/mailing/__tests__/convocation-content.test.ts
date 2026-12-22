import { describe, expect, it } from "vitest"

import {
  getConvocationContext,
  getRoomLink,
} from "@/areas/deferred-exams/mailing/utils/convocation-content"
import { EMAIL_TEMPLATES } from "@/lib/mail/templates"

const context = getConvocationContext({
  email: "ada.lovelace@epfl.ch",
  firstName: "Ada",
  lastName: "Lovelace",
  examCode: "MATH-101(f)",
  examName: "Analysis I",
  room: "CE 1 3",
  examDate: "2026-07-06",
  startTime: "08:15",
  endTime: "10:15",
})

describe("getRoomLink", () => {
  it("encodes the room so that the link is not cut", () => {
    expect(getRoomLink("CO 021")).toBe("https://plan.epfl.ch/?room==CO%20021")
    expect(getRoomLink("A&B #1")).toBe(
      "https://plan.epfl.ch/?room==A%26B%20%231",
    )
  })
})

describe("getConvocationContext", () => {
  it("gives the values of the student, with the date in the Swiss format", () => {
    expect(context).toEqual({
      "student.email": "ada.lovelace@epfl.ch",
      "student.firstName": "Ada",
      "student.lastName": "Lovelace",
      examCode: "MATH-101(f)",
      examName: "Analysis I",
      examDate: "06.07.2026",
      startTime: "08:15",
      endTime: "10:15",
      room: "CE 1 3",
      roomLink: "https://plan.epfl.ch/?room==CE%201%203",
    })
  })

  // A missing one would be an empty text in the email, without any error
  it("fills every placeholder of the template", () => {
    const tokens = EMAIL_TEMPLATES.deferred_exam_convocation.placeholders.map(
      ({ token }) => token,
    )

    expect(Object.keys(context).sort()).toEqual([...tokens].sort())
  })
})
