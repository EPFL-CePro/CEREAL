import { type CheckedMailingRow } from "@/areas/deferred-exams/mailing/types"

const STATUS_BADGES: Record<
  CheckedMailingRow["status"],
  { label: string; className: string }
> = {
  ready: { label: "Ready", className: "bg-green-100 text-green-800" },
  blocked: { label: "Blocked", className: "bg-danger-100 text-danger-800" },
  already_sent: {
    label: "Already sent",
    className: "bg-gray-100 text-gray-700",
  },
  changed: {
    label: "Changed since sent",
    className: "bg-amber-100 text-amber-800",
  },
}

const formatSentDate = (date: Date) =>
  new Date(date).toLocaleDateString("fr-CH", { timeZone: "Europe/Zurich" })

function getMessages(row: CheckedMailingRow): string[] {
  const messages = [...row.errors, ...row.warnings]
  if (row.status === "already_sent") {
    messages.push(`Sent on ${formatSentDate(row.sent.sentAt)}.`)
  }
  if (row.status === "changed") {
    const { sentAt, room, startTime, endTime } = row.sent
    messages.push(
      `Sent on ${formatSentDate(sentAt)} with ${room}, ${startTime}–${endTime}. Check it to send it again.`,
    )
  }
  return messages
}

// Rows of the file with their status, and the choice of the ones to send
export function MailingRowsTable({
  rows,
  selected,
  previewed,
  onSelect,
  onSelectReady,
  onPreview,
}: {
  rows: CheckedMailingRow[]
  selected: Set<number> // Row numbers
  previewed: number | null
  onSelect: (rowNumber: number, isSelected: boolean) => void
  onSelectReady: (isSelected: boolean) => void
  onPreview: (rowNumber: number) => void
}) {
  const ready = rows.filter(({ status }) => status === "ready")

  return (
    <table className="w-full text-left text-sm">
      <thead className="sticky top-0 bg-white text-xs uppercase text-slate-500">
        <tr>
          <th className="px-2 py-2">
            <input
              aria-label="Select all the ready rows"
              checked={
                ready.length > 0 &&
                ready.every(({ rowNumber }) => selected.has(rowNumber))
              }
              disabled={ready.length === 0}
              onChange={({ target }) => onSelectReady(target.checked)}
              type="checkbox"
            />
          </th>
          <th className="px-2 py-2">Row</th>
          <th className="px-2 py-2">Student</th>
          <th className="px-2 py-2">Exam</th>
          <th className="px-2 py-2">Room</th>
          <th className="px-2 py-2">Time</th>
          <th className="px-2 py-2">Status</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => {
          const { rowNumber, values, status } = row
          const canSend = status === "ready" || status === "changed"
          const badge = STATUS_BADGES[status]
          return (
            <tr
              className={`border-t border-slate-100 align-top ${rowNumber === previewed ? "bg-primary-50" : ""}`}
              key={rowNumber}
            >
              <td className="px-2 py-2">
                <input
                  aria-label={`Send row ${rowNumber}`}
                  checked={selected.has(rowNumber)}
                  disabled={!canSend}
                  onChange={({ target }) => onSelect(rowNumber, target.checked)}
                  type="checkbox"
                />
              </td>
              <td className="px-2 py-2 text-slate-500">{rowNumber}</td>
              <td className="px-2 py-2">
                {canSend ? (
                  <button
                    className="cursor-pointer text-left font-medium text-primary-600 hover:underline"
                    onClick={() => onPreview(rowNumber)}
                    title="Show the email"
                    type="button"
                  >
                    {values.firstName} {values.lastName}
                  </button>
                ) : (
                  <span className="font-medium">
                    {values.firstName} {values.lastName}
                  </span>
                )}
                <p className="text-xs text-slate-500">{values.email}</p>
              </td>
              <td className="px-2 py-2">{values.examCode}</td>
              <td className="px-2 py-2">{values.room}</td>
              <td className="whitespace-nowrap px-2 py-2">
                {values.startTime}–{values.endTime}
              </td>
              <td className="px-2 py-2">
                <span
                  className={`inline-block whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${badge.className}`}
                >
                  {badge.label}
                </span>
                {getMessages(row).map((message) => (
                  <p className="mt-1 text-xs text-slate-600" key={message}>
                    {message}
                  </p>
                ))}
              </td>
            </tr>
          )
        })}
      </tbody>
    </table>
  )
}
