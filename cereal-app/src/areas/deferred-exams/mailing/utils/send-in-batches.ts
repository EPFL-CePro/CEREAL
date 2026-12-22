import {
  type ConvocationToSend,
  MAILING_BATCH_SIZE,
} from "@/areas/deferred-exams/mailing/schemas"
import { type ConvocationResult } from "@/areas/deferred-exams/mailing/types"

type BatchResponse =
  | { success: true; results: ConvocationResult[] }
  | { success: false; error: string }

/* Sends the rows batch after batch, giving the results of each one as it goes.
Stops when a batch is refused, or when all its emails have failed (the mail
server is probably down). Returns why it stopped, null when every row was
handled. */
export async function sendInBatches(
  rows: ConvocationToSend[],
  sendBatch: (batch: ConvocationToSend[]) => Promise<BatchResponse>,
  onResults: (results: ConvocationResult[]) => void,
): Promise<string | null> {
  for (let start = 0; start < rows.length; start += MAILING_BATCH_SIZE) {
    const response = await sendBatch(
      rows.slice(start, start + MAILING_BATCH_SIZE),
    )
    if (!response.success) return response.error
    onResults(response.results)

    const isLast = start + MAILING_BATCH_SIZE >= rows.length
    if (
      !isLast &&
      response.results.every(({ status }) => status === "failed")
    ) {
      return "The last emails have all failed: the sending was stopped."
    }
  }
  return null
}
