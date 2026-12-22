import { describe, expect, it, vi } from "vitest"

import { type ConvocationToSend } from "@/areas/deferred-exams/mailing/schemas"
import { type ConvocationResult } from "@/areas/deferred-exams/mailing/types"
import { sendInBatches } from "@/areas/deferred-exams/mailing/utils/send-in-batches"

const rows = Array.from(
  { length: 25 },
  (_, index) => ({ rowNumber: index + 2 }) as ConvocationToSend,
)

const respond =
  (status: ConvocationResult["status"]) =>
  async (batch: ConvocationToSend[]) => ({
    success: true as const,
    results: batch.map(({ rowNumber }) => ({ rowNumber, status })),
  })

describe("sendInBatches", () => {
  it("sends every row once, in order, batch after batch", async () => {
    const send = vi.fn(respond("sent"))
    const onResults = vi.fn()

    expect(await sendInBatches(rows, send, onResults)).toBeNull()
    expect(send.mock.calls.map(([batch]) => batch.length)).toEqual([10, 10, 5])
    expect(
      onResults.mock.calls.flatMap(([results]) =>
        results.map((result: ConvocationResult) => result.rowNumber),
      ),
    ).toEqual(rows.map(({ rowNumber }) => rowNumber))
  })

  it("stops when every email of a batch has failed", async () => {
    const send = vi.fn(respond("failed"))

    expect(await sendInBatches(rows, send, vi.fn())).toContain("stopped")
    expect(send).toHaveBeenCalledTimes(1)
  })

  it("goes on when only some emails have failed", async () => {
    const send = vi.fn(async (batch: ConvocationToSend[]) => ({
      success: true as const,
      results: batch.map(({ rowNumber }, index) => ({
        rowNumber,
        status: index === 0 ? ("sent" as const) : ("failed" as const),
      })),
    }))

    expect(await sendInBatches(rows, send, vi.fn())).toBeNull()
    expect(send).toHaveBeenCalledTimes(3)
  })

  it("stops when a batch is refused", async () => {
    const send = vi.fn(async () => ({
      success: false as const,
      error: "Emails are disabled",
    }))

    expect(await sendInBatches(rows, send, vi.fn())).toBe("Emails are disabled")
    expect(send).toHaveBeenCalledTimes(1)
  })
})
