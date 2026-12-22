// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"

import { MailingHistory } from "@/areas/deferred-exams/mailing/components/MailingHistory"
import { type MailingSummary } from "@/areas/deferred-exams/mailing/types"

const MAILING: MailingSummary = {
  id: 1,
  examDate: "2026-07-06",
  fileName: "deferred.xlsx",
  rowCount: 2,
  createdAt: new Date("2026-07-01T08:00:00Z"),
  createdBy: "Grace Hopper",
  convocations: [
    {
      id: 10,
      email: "ada@epfl.ch",
      examCode: "MATH-101",
      room: "CE 1 3",
      startTime: "08:15",
      endTime: "10:15",
      sentAt: new Date("2026-07-01T08:00:05Z"),
    },
  ],
}

afterEach(cleanup)

describe("MailingHistory", () => {
  it("shows nothing without mailing", () => {
    const { container } = render(<MailingHistory mailings={[]} />)
    expect(container.innerHTML).toBe("")
  })

  it("shows what was sent, and what is missing", () => {
    render(
      <MailingHistory
        mailings={[MAILING, { ...MAILING, id: 2, convocations: [] }]}
      />,
    )
    expect(screen.getByText("1 email(s) in 2 mailing(s)")).toBeTruthy()
    expect(screen.getByText("1/2 sent")).toBeTruthy()
    expect(screen.getByText("0/2 sent")).toBeTruthy()
    expect(screen.getByText("ada@epfl.ch")).toBeTruthy()
    // Swiss time
    expect(screen.getAllByText(/10:00 by Grace Hopper/)).toHaveLength(2)
    expect(screen.queryByText(/Exams of/)).toBeNull()
  })

  it("tells the day of the exams when asked", () => {
    render(<MailingHistory mailings={[MAILING]} showExamDate />)
    expect(screen.getByText(/Exams of 06\.07\.2026/)).toBeTruthy()
  })
})
