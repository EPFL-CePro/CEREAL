// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import AccommodationsModal from "@/areas/deferred-exams/absences/components/AccommodationsModal"
import {
  type AbsenceAccommodations,
  getAbsenceAccommodations,
  saveSaeAccommodations,
} from "@/areas/deferred-exams/absences/sae-actions"
import { type Absence } from "@/areas/deferred-exams/absences/types/absence"
import { NO_ACCOMMODATIONS } from "@/areas/deferred-exams/shared/utils/commission-decision"

vi.mock("@/areas/deferred-exams/absences/sae-actions", () => ({
  getAbsenceAccommodations: vi.fn(),
  saveSaeAccommodations: vi.fn(),
}))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

const ABSENCE = {
  id: "1",
  sciper: 111111,
  first_name: "Ada",
  last_name: "Lovelace",
} as Absence

const DETAILS: AbsenceAccommodations = {
  absenceId: 1,
  decisions: [
    "Tiers temps supplémentaire pour les examens écrits.[br]Tablette.",
  ],
  analysis: { status: "unknown" },
  saeDecision: {
    reviewedAt: null,
    reviewedBy: null,
    extraTimePercent: null,
    breaksCapPercent: null,
  },
  registrations: [
    {
      id: 10,
      exam_code: "CS-101",
      exam_name: "Programming",
      exam_date: new Date("2026-06-03"),
      tablet_requested: null,
      deferredExamDate: "2027-01-20",
      display: { status: "to_review" },
    },
  ],
}

function renderModal() {
  const onSaved = vi.fn()
  render(
    <AccommodationsModal
      absence={ABSENCE}
      onClose={vi.fn()}
      onSaved={onSaved}
    />,
  )
  return onSaved
}

afterEach(cleanup)

beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(getAbsenceAccommodations).mockResolvedValue(DETAILS)
  vi.mocked(saveSaeAccommodations).mockResolvedValue()
})

describe("AccommodationsModal", () => {
  it("shows the decision, the result and the deferred exam date", async () => {
    renderModal()

    expect(await screen.findByText(/Tiers temps supplémentaire/)).toBeTruthy()
    expect(getAbsenceAccommodations).toHaveBeenCalledWith(1)
    expect(screen.getAllByText("To review").length).toBeGreaterThan(0)
    expect(screen.getByText("20/01/2027")).toBeTruthy()
  })

  it("saves the decision of the SAE once every tablet is answered", async () => {
    const onSaved = renderModal()
    await screen.findByText(/Tiers temps supplémentaire/)

    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Save" })
    expect(save.disabled).toBe(true)

    fireEvent.click(screen.getAllByRole("button", { name: "Third time" })[0])
    fireEvent.change(screen.getByLabelText("Breaks compensated, up to"), {
      target: { value: "20,5" },
    })
    fireEvent.click(screen.getByRole("radio", { name: "Yes" }))
    expect(save.disabled).toBe(false)

    fireEvent.click(save)

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(saveSaeAccommodations).toHaveBeenCalledWith(1, {
      extraTimePercent: 33.33,
      breaksCapPercent: 20.5,
      tablets: [{ registrationId: 10, tabletRequested: true }],
    })
  })

  it("does not save an invalid percent", async () => {
    renderModal()
    await screen.findByText(/Tiers temps supplémentaire/)

    fireEvent.change(screen.getByLabelText("Extra time"), {
      target: { value: "150" },
    })
    fireEvent.click(screen.getByRole("radio", { name: "No" }))

    expect(
      screen.getByRole<HTMLButtonElement>("button", { name: "Save" }).disabled,
    ).toBe(true)
    expect(screen.getByText(/at most 100/)).toBeTruthy()
  })

  it("shows To review when the decision could not be read, even without exam", async () => {
    vi.mocked(getAbsenceAccommodations).mockResolvedValue({
      ...DETAILS,
      registrations: [],
    })
    renderModal()

    expect(await screen.findByText("To review")).toBeTruthy()
    expect(screen.queryByText(/normally reliable/)).toBeNull()
  })

  it("shows a decision read automatically as reliable", async () => {
    vi.mocked(getAbsenceAccommodations).mockResolvedValue({
      ...DETAILS,
      analysis: {
        status: "known",
        accommodations: { ...NO_ACCOMMODATIONS, extraTimePercent: 33.33 },
      },
      registrations: [
        {
          ...DETAILS.registrations[0],
          display: {
            status: "reviewed",
            source: "bo",
            extraTimePercent: 33.33,
            breaksCapPercent: null,
            tablet: false,
            badges: ["+33%"],
          },
        },
      ],
    })
    renderModal()

    expect(await screen.findByText(/normally reliable/)).toBeTruthy()
  })

  it("starts from the decision of the SAE when there is one", async () => {
    vi.mocked(getAbsenceAccommodations).mockResolvedValue({
      ...DETAILS,
      analysis: {
        status: "known",
        accommodations: { ...NO_ACCOMMODATIONS, extraTimePercent: 33.33 },
      },
      saeDecision: {
        reviewedAt: new Date(2026, 11, 10),
        reviewedBy: 222222,
        extraTimePercent: 25,
        breaksCapPercent: null,
      },
    })
    renderModal()

    expect(
      await screen.findByText(/Entered by the SAE on 10\/12\/2026/),
    ).toBeTruthy()
    expect(screen.getByLabelText<HTMLInputElement>("Extra time").value).toBe(
      "25",
    )
  })
})
