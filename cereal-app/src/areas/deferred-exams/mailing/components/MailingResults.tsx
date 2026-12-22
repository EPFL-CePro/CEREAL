import {
  type CheckedMailingRow,
  type ConvocationResult,
} from "@/areas/deferred-exams/mailing/types"
import Callout from "@/components/ui/Callout"

// Progress of the sending, then what was not sent
export function MailingResults({
  rows,
  total,
  results,
  isSending,
  stopReason,
}: {
  rows: CheckedMailingRow[]
  total: number // Convocations to send
  results: ConvocationResult[]
  isSending: boolean
  stopReason: string | null
}) {
  const sentCount = results.filter(({ status }) => status === "sent").length
  const toReport = results.filter(
    ({ status, message }) => status !== "sent" || message,
  )
  const isComplete = !isSending && !stopReason && sentCount === total

  return (
    <div className="grid gap-4 text-sm">
      {isSending ? (
        <p>Sending… Keep this page open until the end.</p>
      ) : (
        <Callout type={isComplete ? "success" : "warning"}>
          {sentCount} of {total} convocation(s) sent. {stopReason}
        </Callout>
      )}

      <div className="flex items-center gap-3">
        <progress
          aria-label="Convocations handled"
          className="h-2 w-full accent-primary-600"
          max={total}
          value={results.length}
        />
        <span className="whitespace-nowrap text-slate-500">
          {results.length} / {total}
        </span>
      </div>

      {toReport.length > 0 && (
        <ul className="grid gap-1">
          {toReport.map(({ rowNumber, status, message }) => {
            const row = rows.find((r) => r.rowNumber === rowNumber)
            return (
              <li key={rowNumber}>
                <span className="font-medium">
                  Row {rowNumber} · {row?.values.firstName}{" "}
                  {row?.values.lastName}
                </span>{" "}
                ({status}): {message}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
