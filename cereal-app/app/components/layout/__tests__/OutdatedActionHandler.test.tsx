// @vitest-environment jsdom
import { UnrecognizedActionError } from "next/dist/client/components/unrecognized-action-error"

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { OutdatedActionHandler } from "@/app/components/layout/OutdatedActionHandler"
import { ConfirmProvider } from "@/app/components/ui/ConfirmProvider"
import { reloadIfOutdatedAction } from "@/app/lib/server-actions/outdated-action"

const MESSAGE = /CEREAL has been updated/

const outdatedActionError = () =>
  new UnrecognizedActionError(
    'Server Action "abc" was not found on the server.',
  )

// jsdom has no showModal() and its window.location.reload can't be spied on
const originalLocation = Object.getOwnPropertyDescriptor(window, "location")!
const reload = vi.fn()

beforeEach(() => {
  HTMLDialogElement.prototype.showModal = vi.fn()
  Object.defineProperty(window, "location", {
    configurable: true,
    value: { ...window.location, reload },
  })
})

afterEach(() => {
  cleanup()
  reload.mockReset()
  Object.defineProperty(window, "location", originalLocation)
})

function renderHandler() {
  render(
    <ConfirmProvider>
      <OutdatedActionHandler />
    </ConfirmProvider>,
  )
}

/** Like a Server Action called without try/catch */
function rejectWithoutCatch(reason: unknown) {
  const event = new PromiseRejectionEvent("unhandledrejection", {
    promise: Promise.resolve(),
    reason,
    cancelable: true,
  })
  act(() => {
    window.dispatchEvent(event)
  })
  return event
}

describe("OutdatedActionHandler", () => {
  it("asks to reload and reloads on OK", async () => {
    renderHandler()

    act(() => {
      reloadIfOutdatedAction(outdatedActionError())
    })
    expect(screen.getByText(MESSAGE)).toBeTruthy()

    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "OK", hidden: true }))
    })
    expect(reload).toHaveBeenCalledOnce()
  })

  it("stays on the page on Cancel, and asks again on the next failure", async () => {
    renderHandler()

    act(() => {
      reloadIfOutdatedAction(outdatedActionError())
    })
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: "Cancel", hidden: true }),
      )
    })
    expect(reload).not.toHaveBeenCalled()
    expect(screen.queryByText(MESSAGE)).toBeNull()

    act(() => {
      reloadIfOutdatedAction(outdatedActionError())
    })
    expect(screen.getByText(MESSAGE)).toBeTruthy()
  })

  it("shows a single dialog when several actions fail at once", () => {
    renderHandler()

    act(() => {
      reloadIfOutdatedAction(outdatedActionError())
      reloadIfOutdatedAction(outdatedActionError())
    })

    expect(screen.getAllByText(MESSAGE)).toHaveLength(1)
  })

  it("handles outdated Server Actions called without try/catch", () => {
    renderHandler()

    const event = rejectWithoutCatch(outdatedActionError())

    expect(event.defaultPrevented).toBe(true)
    expect(screen.getByText(MESSAGE)).toBeTruthy()
  })

  it("leaves other errors alone", () => {
    renderHandler()

    // In a catch block: false lets the component show its own error
    expect(reloadIfOutdatedAction(new Error("Database error"))).toBe(false)
    // Without try/catch: still reported in the console
    const event = rejectWithoutCatch(new Error("Database error"))

    expect(event.defaultPrevented).toBe(false)
    expect(screen.queryByText(MESSAGE)).toBeNull()
  })
})
