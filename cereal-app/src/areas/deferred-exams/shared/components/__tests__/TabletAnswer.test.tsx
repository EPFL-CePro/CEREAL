// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import TabletAnswer from "@/areas/deferred-exams/shared/components/TabletAnswer"

afterEach(cleanup)

function renderAnswer(value: boolean | undefined) {
  const onChange = vi.fn()
  render(
    <TabletAnswer
      examName="Programming"
      name="tablet-CS-101"
      value={value}
      onChange={onChange}
    />,
  )
  return onChange
}

describe("TabletAnswer", () => {
  it("has no answer selected at first", () => {
    renderAnswer(undefined)

    for (const radio of screen.getAllByRole<HTMLInputElement>("radio")) {
      expect(radio.checked).toBe(false)
    }
  })

  it("shows the given answer", () => {
    renderAnswer(false)

    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: "No" }).checked,
    ).toBe(true)
    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: "Yes" }).checked,
    ).toBe(false)
  })

  it("sends true for Yes and false for No", () => {
    const onChange = renderAnswer(undefined)

    fireEvent.click(screen.getByRole("radio", { name: "Yes" }))
    expect(onChange).toHaveBeenLastCalledWith(true)

    fireEvent.click(screen.getByRole("radio", { name: "No" }))
    expect(onChange).toHaveBeenLastCalledWith(false)
  })
})
