// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import TimeInput from "@/app/components/forms/TimeInput"

afterEach(cleanup)

function renderInput(value: string) {
  const onChange = vi.fn()
  render(
    <TimeInput aria-label="Start time" onChange={onChange} value={value} />,
  )
  return {
    onChange,
    input: screen.getByLabelText<HTMLInputElement>("Start time"),
  }
}

describe("TimeInput", () => {
  it("shows the time as given, in 24 h", () => {
    const { input } = renderInput("13:15")
    expect(input.value).toBe("13:15")
    expect(input.type).toBe("text")
  })

  it("keeps only digits and colons while typing", () => {
    const { onChange, input } = renderInput("")
    fireEvent.change(input, { target: { value: "8h15" } })
    expect(onChange).toHaveBeenLastCalledWith("815")
  })

  it("puts the time in shape when the field is left", () => {
    const { onChange, input } = renderInput("815")
    fireEvent.blur(input)
    expect(onChange).toHaveBeenLastCalledWith("08:15")
  })
})
