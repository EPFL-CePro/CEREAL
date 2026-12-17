// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import StudentAccommodations from "@/areas/deferred-exams/registration/components/StudentAccommodations"
import { NO_ACCOMMODATIONS } from "@/areas/deferred-exams/shared/utils/commission-decision"

afterEach(cleanup)

describe("StudentAccommodations", () => {
  it("lists every right with its end date", () => {
    render(
      <StudentAccommodations
        accommodations={{
          extraTimePercent: 33.33,
          breaksCapPercent: 20,
          tablet: true,
          validUntil: "2027-07-20",
        }}
      />,
    )

    expect(screen.getByText("Your accommodations")).toBeTruthy()
    expect(
      screen.getByText("Extra time: +33.33% of the exam duration"),
    ).toBeTruthy()
    expect(screen.getByText(/up to 20% of the exam duration/)).toBeTruthy()
    expect(screen.getByText("Use of a tablet")).toBeTruthy()
    expect(screen.getByText("Valid until 20.07.2027.")).toBeTruthy()
  })

  it("lists only the given rights", () => {
    render(
      <StudentAccommodations
        accommodations={{ ...NO_ACCOMMODATIONS, tablet: true }}
      />,
    )

    expect(screen.getAllByRole("listitem")).toHaveLength(1)
    expect(screen.queryByText(/Valid until/)).toBeNull()
  })
})
