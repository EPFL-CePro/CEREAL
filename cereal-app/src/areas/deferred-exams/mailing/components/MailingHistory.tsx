import { ChevronRightIcon } from "@heroicons/react/24/outline"

import { type MailingSummary } from "@/areas/deferred-exams/mailing/types"

const summaryClass =
  "flex cursor-pointer list-none items-center gap-2 px-3 py-2 [&::-webkit-details-marker]:hidden"

const formatDateTime = (date: Date) =>
  new Date(date).toLocaleString("fr-CH", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Europe/Zurich",
  })

const formatExamDate = (date: string) => date.split("-").reverse().join(".")

function MailingDetails({
  mailing,
  showExamDate,
}: {
  mailing: MailingSummary
  showExamDate: boolean
}) {
  const { convocations, rowCount } = mailing
  const isComplete = convocations.length >= rowCount

  return (
    <details className="group/mailing border-t border-slate-200">
      <summary className={summaryClass}>
        <ChevronRightIcon className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open/mailing:rotate-90" />
        <div className="min-w-0">
          <p className="truncate font-medium">{mailing.fileName}</p>
          <p className="text-xs text-slate-500">
            {formatDateTime(mailing.createdAt)} by {mailing.createdBy}
            {showExamDate && ` · Exams of ${formatExamDate(mailing.examDate)}`}
          </p>
        </div>
        <span
          className={`ml-auto shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${isComplete ? "bg-green-100 text-green-800" : "bg-amber-100 text-amber-800"}`}
        >
          {convocations.length}/{rowCount} sent
        </span>
      </summary>

      {convocations.length > 0 && (
        <div className="max-h-96 overflow-auto border-t border-slate-100">
          <table className="w-full text-left">
            <thead className="text-xs uppercase text-slate-500">
              <tr>
                <th className="px-3 py-2">Student</th>
                <th className="px-3 py-2">Exam</th>
                <th className="px-3 py-2">Room</th>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Sent</th>
              </tr>
            </thead>
            <tbody>
              {convocations.map((convocation) => (
                <tr className="border-t border-slate-100" key={convocation.id}>
                  <td className="px-3 py-2">{convocation.email}</td>
                  <td className="px-3 py-2">{convocation.examCode}</td>
                  <td className="px-3 py-2">{convocation.room}</td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {convocation.startTime}–{convocation.endTime}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2">
                    {formatDateTime(convocation.sentAt)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </details>
  )
}

// Mailings already done, folded. Nothing when there is none.
export function MailingHistory({
  mailings,
  showExamDate = false,
}: {
  mailings: MailingSummary[]
  showExamDate?: boolean
}) {
  if (mailings.length === 0) return null
  const sentCount = mailings.reduce(
    (total, { convocations }) => total + convocations.length,
    0,
  )

  return (
    <details className="group/history rounded-md border border-slate-200 bg-white text-sm">
      <summary className={summaryClass}>
        <ChevronRightIcon className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open/history:rotate-90" />
        <span className="font-medium">Mails sent to students</span>
        <span className="ml-auto text-slate-500">
          {sentCount} email(s) in {mailings.length} mailing(s)
        </span>
      </summary>
      {mailings.map((mailing) => (
        <MailingDetails
          key={mailing.id}
          mailing={mailing}
          showExamDate={showExamDate}
        />
      ))}
    </details>
  )
}
