import { describe, expect, it } from "vitest"

import { type AbsenceAccommodations } from "@/areas/deferred-exams/absences/sae-actions"
import {
  getInitialSaeForm,
  parsePercentInput,
  THIRD_TIME_INPUT,
} from "@/areas/deferred-exams/absences/utils/sae-form"
import { NO_ACCOMMODATIONS } from "@/areas/deferred-exams/shared/utils/commission-decision"

const NOT_REVIEWED = {
  reviewedAt: null,
  reviewedBy: null,
  extraTimePercent: null,
  breaksCapPercent: null,
}

function details(
  overrides: Partial<AbsenceAccommodations>,
): AbsenceAccommodations {
  return {
    absenceId: 1,
    decisions: [],
    analysis: null,
    saeDecision: NOT_REVIEWED,
    registrations: [],
    ...overrides,
  }
}

function registration(id: number, tablet: boolean | null) {
  return {
    id,
    exam_code: "CS-101",
    exam_name: "Programming",
    exam_date: new Date("2026-06-03"),
    tablet_requested: tablet,
    deferredExamDate: null,
    display: { status: "to_review" } as const,
  }
}

describe("parsePercentInput", () => {
  it.each([
    ["33.33", 33.33],
    ["33,33", 33.33],
    [" 20 ", 20],
    ["100", 100],
    ["0.5", 0.5],
  ])("reads %j as %j", (text, value) => {
    expect(parsePercentInput(text)).toEqual({ valid: true, value })
  })

  it("reads an empty field as no right", () => {
    expect(parsePercentInput("  ")).toEqual({ valid: true, value: null })
  })

  it.each(["0", "100.01", "12.345", "-5", "abc", "33%", "1e2"])(
    "refuses %j",
    (text) => {
      expect(parsePercentInput(text)).toEqual({ valid: false })
    },
  )

  it("accepts the third time shortcut", () => {
    expect(parsePercentInput(THIRD_TIME_INPUT)).toEqual({
      valid: true,
      value: 33.33,
    })
  })
})

describe("getInitialSaeForm", () => {
  it("starts from the decision of the SAE", () => {
    expect(
      getInitialSaeForm(
        details({
          analysis: {
            status: "known",
            accommodations: { ...NO_ACCOMMODATIONS, extraTimePercent: 33.33 },
          },
          saeDecision: {
            ...NOT_REVIEWED,
            reviewedAt: new Date("2026-12-10T10:00:00Z"),
            breaksCapPercent: 20,
          },
        }),
      ),
    ).toEqual({ extraTime: "", breaksCap: "20", tablets: {} })
  })

  it("starts from the analysis of the BO file when the SAE has not reviewed", () => {
    expect(
      getInitialSaeForm(
        details({
          analysis: {
            status: "known",
            accommodations: {
              ...NO_ACCOMMODATIONS,
              extraTimePercent: 33.33,
              breaksCapPercent: 33.33,
            },
          },
        }),
      ),
    ).toMatchObject({ extraTime: "33.33", breaksCap: "33.33" })
  })

  it("starts empty when the decision could not be read", () => {
    for (const analysis of [{ status: "unknown" } as const, null]) {
      expect(getInitialSaeForm(details({ analysis }))).toMatchObject({
        extraTime: "",
        breaksCap: "",
      })
    }
  })

  it("keeps the tablet answers given, the others stay unanswered", () => {
    expect(
      getInitialSaeForm(
        details({
          registrations: [
            registration(10, true),
            registration(11, false),
            registration(12, null),
          ],
        }),
      ).tablets,
    ).toEqual({ 10: true, 11: false })
  })
})
