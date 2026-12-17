import { describe, expect, it } from "vitest"

import {
  type AccommodationDisplayInput,
  getAccommodationDisplay,
  hasAccommodationsToOrganise,
  type SaeDecision,
  toSaeDecision,
} from "@/areas/deferred-exams/shared/utils/accommodation-display"
import {
  type Accommodations,
  NO_ACCOMMODATIONS,
  THIRD_TIME_PERCENT,
} from "@/areas/deferred-exams/shared/utils/commission-decision"

const DEFERRED_EXAM_DATE = "2027-01-20"

const NOT_REVIEWED: SaeDecision = {
  reviewedAt: null,
  extraTimePercent: null,
  breaksCapPercent: null,
}

const known = (accommodations: Partial<Accommodations>) =>
  ({
    status: "known",
    accommodations: { ...NO_ACCOMMODATIONS, ...accommodations },
  }) as const

function display(input: Partial<AccommodationDisplayInput>) {
  return getAccommodationDisplay({
    analysis: known({}),
    saeDecision: NOT_REVIEWED,
    tabletRequested: null,
    deferredExamDate: DEFERRED_EXAM_DATE,
    ...input,
  })
}

describe("getAccommodationDisplay", () => {
  describe("from the BO file", () => {
    it("shows the rights found by the analyzer", () => {
      expect(
        display({
          analysis: known({
            extraTimePercent: THIRD_TIME_PERCENT,
            breaksCapPercent: THIRD_TIME_PERCENT,
            tablet: true,
          }),
          tabletRequested: true,
        }),
      ).toEqual({
        status: "reviewed",
        source: "bo",
        extraTimePercent: 33.33,
        breaksCapPercent: 33.33,
        tablet: true,
        badges: ["+33%", "Breaks ≤33%", "Tablet"],
      })
    })

    it("shows the tablet only when the student asked for it for this exam", () => {
      for (const tabletRequested of [false, null]) {
        expect(
          display({ analysis: known({ tablet: true }), tabletRequested }),
        ).toMatchObject({ status: "reviewed", tablet: false, badges: [] })
      }
    })

    it("shows a student without rights as reviewed, without badges", () => {
      expect(display({})).toEqual({
        status: "reviewed",
        source: "bo",
        extraTimePercent: null,
        breaksCapPercent: null,
        tablet: false,
        badges: [],
      })
    })

    it("rounds the percents of the badges only", () => {
      expect(
        display({
          analysis: known({ extraTimePercent: 20, breaksCapPercent: 12.6 }),
        }),
      ).toMatchObject({
        extraTimePercent: 20,
        breaksCapPercent: 12.6,
        badges: ["+20%", "Breaks ≤13%"],
      })
    })
  })

  describe("to review", () => {
    it("when the analyzer could not read the decision", () => {
      expect(display({ analysis: { status: "unknown" } })).toEqual({
        status: "to_review",
      })
    })

    it("when no BO file is uploaded", () => {
      expect(display({ analysis: null })).toEqual({ status: "to_review" })
    })

    it("when the rights end before the deferred exam", () => {
      expect(
        display({
          analysis: known({ tablet: true, validUntil: "2027-01-19" }),
        }),
      ).toEqual({ status: "to_review" })
    })

    it("when the rights have an end date and the exam is not planned yet", () => {
      expect(
        display({
          analysis: known({ tablet: true, validUntil: "2099-12-31" }),
          deferredExamDate: null,
        }),
      ).toEqual({ status: "to_review" })
    })

    it("not when the rights have no end date and the exam is not planned yet", () => {
      expect(
        display({ analysis: known({ tablet: true }), deferredExamDate: null }),
      ).toMatchObject({ status: "reviewed", source: "bo" })
    })

    it("not when the rights end on the day of the deferred exam", () => {
      expect(
        display({
          analysis: known({ tablet: true, validUntil: DEFERRED_EXAM_DATE }),
        }),
      ).toMatchObject({ status: "reviewed", source: "bo" })
    })

    it("not when an end date is given without any right", () => {
      expect(
        display({ analysis: known({ validUntil: "2020-01-01" }) }),
      ).toMatchObject({ status: "reviewed", source: "bo" })
    })
  })

  describe("decision of the SAE", () => {
    const REVIEWED: SaeDecision = {
      reviewedAt: new Date("2026-12-10T10:00:00Z"),
      extraTimePercent: 25,
      breaksCapPercent: null,
    }

    it("wins over the analysis of the BO file", () => {
      expect(
        display({
          analysis: known({ extraTimePercent: THIRD_TIME_PERCENT }),
          saeDecision: REVIEWED,
          tabletRequested: true,
        }),
      ).toEqual({
        status: "reviewed",
        source: "sae",
        extraTimePercent: 25,
        breaksCapPercent: null,
        tablet: true,
        badges: ["+25%", "Tablet"],
      })
    })

    it.each([
      ["an unknown analysis", { status: "unknown" } as const],
      ["no BO file", null],
      ["expired rights", known({ tablet: true, validUntil: "2020-01-01" })],
    ])("replaces %s", (_, analysis) => {
      expect(display({ analysis, saeDecision: REVIEWED })).toMatchObject({
        status: "reviewed",
        source: "sae",
      })
    })

    it("can give no right at all", () => {
      expect(
        display({
          analysis: known({ extraTimePercent: THIRD_TIME_PERCENT }),
          saeDecision: { ...REVIEWED, extraTimePercent: null },
        }),
      ).toMatchObject({ status: "reviewed", source: "sae", badges: [] })
    })
  })
})

describe("toSaeDecision", () => {
  it("reads the decimals of the database as numbers", () => {
    const reviewedAt = new Date("2026-12-10T10:00:00Z")

    expect(
      toSaeDecision({
        sae_reviewed_at: reviewedAt,
        sae_reviewed_by: 222222,
        sae_extra_time_percent: { toString: () => "33.33" },
        sae_breaks_cap_percent: null,
      }),
    ).toEqual({
      reviewedAt,
      reviewedBy: 222222,
      extraTimePercent: 33.33,
      breaksCapPercent: null,
    })
  })
})

describe("hasAccommodationsToOrganise", () => {
  it("is true for known accommodations and for those to review", () => {
    expect(
      hasAccommodationsToOrganise(
        display({ analysis: known({ tablet: true }), tabletRequested: true }),
      ),
    ).toBe(true)
    expect(hasAccommodationsToOrganise({ status: "to_review" })).toBe(true)
  })

  it("is false without accommodations for this exam", () => {
    expect(hasAccommodationsToOrganise(display({}))).toBe(false)
    // Tablet right, but no tablet asked for this exam
    expect(
      hasAccommodationsToOrganise(
        display({ analysis: known({ tablet: true }), tabletRequested: false }),
      ),
    ).toBe(false)
  })
})
