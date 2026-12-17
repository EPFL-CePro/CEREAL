// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { AccommodationBadges } from "@/areas/deferred-exams/shared/components/AccommodationBadges"

afterEach(cleanup)

const REVIEWED = {
  status: "reviewed",
  source: "bo",
  extraTimePercent: 33.33,
  breaksCapPercent: null,
  tablet: true,
} as const

describe("AccommodationBadges", () => {
  it("shows one badge per accommodation", () => {
    render(
      <AccommodationBadges
        display={{ ...REVIEWED, badges: ["+33%", "Tablet"] }}
      />,
    )

    expect(screen.getByText("+33%")).toBeTruthy()
    expect(screen.getByText("Tablet")).toBeTruthy()
  })

  it("shows None without accommodations", () => {
    render(<AccommodationBadges display={{ ...REVIEWED, badges: [] }} />)

    expect(screen.getByText("None")).toBeTruthy()
  })

  it("shows a single To review badge", () => {
    render(<AccommodationBadges display={{ status: "to_review" }} />)

    expect(screen.getByText("To review")).toBeTruthy()
  })
})
