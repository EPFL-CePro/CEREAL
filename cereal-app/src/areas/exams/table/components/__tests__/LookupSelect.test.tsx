// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"

import { LookupSelect } from "@/areas/exams/table/components/LookupSelect"

const services = [
  { id: 1, label: "SAC" },
  { id: 2, label: "CEPRO" },
]

afterEach(cleanup)

describe("LookupSelect", () => {
  it("saves the chosen id as a string", () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(<LookupSelect value={1} options={services} onSave={onSave} />)

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "2" } })

    expect(onSave).toHaveBeenCalledWith("2")
  })

  it('selects the empty option for no value and saves it as ""', () => {
    const onSave = vi.fn().mockResolvedValue(undefined)
    render(
      <LookupSelect
        value={null}
        options={services}
        emptyLabel="None"
        onSave={onSave}
      />,
    )

    const select = screen.getByRole<HTMLSelectElement>("combobox")
    expect(select.value).toBe("")

    fireEvent.change(select, { target: { value: "1" } })
    fireEvent.change(select, { target: { value: "" } })

    expect(onSave).toHaveBeenLastCalledWith("")
  })
})
