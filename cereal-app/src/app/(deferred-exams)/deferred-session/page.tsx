import { MailingButton } from "@/areas/deferred-exams/mailing/components/MailingButton"
import { MailingHistory } from "@/areas/deferred-exams/mailing/components/MailingHistory"
import { getActiveSessionMailings } from "@/areas/deferred-exams/mailing/server/queries"
import { getActiveDeferredSessionTracking } from "@/areas/deferred-exams/shared/database"
import { DeferredSessionTracking } from "@/areas/deferred-exams/tracking/components/DeferredSessionTracking"
import { auth } from "@/auth"
import Callout from "@/components/ui/Callout"
import { formatDateOnlyValue } from "@/lib/dates/date-time"

export const metadata = {
  title: "Deferred exams - Session tracking",
}

// Always show the current registrations
export const dynamic = "force-dynamic"

export default async function Page() {
  const session = await auth()
  if (!session?.user) return

  const [tracking, mailings] = await Promise.all([
    getActiveDeferredSessionTracking(),
    getActiveSessionMailings(),
  ])

  // The day was moved or removed after its students were convoked
  const days = tracking?.days.map(({ date }) => formatDateOnlyValue(date)) ?? []
  const mailingsWithoutDay = mailings.filter(
    ({ examDate }) => !days.includes(examDate),
  )

  return (
    <main className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="text-3xl font-semibold">Deferred session tracking</h1>
        {tracking && <p className="text-slate-500">{tracking.name}</p>}
      </div>

      {mailingsWithoutDay.length > 0 && (
        <Callout
          type="warning"
          title="Convocations were sent for a day that is no longer in the session"
        >
          <div className="mt-2 text-slate-900">
            <MailingHistory mailings={mailingsWithoutDay} showExamDate />
          </div>
        </Callout>
      )}

      {tracking ? (
        <DeferredSessionTracking
          renderDayActions={(day) => (
            <MailingButton
              dayId={day.id}
              examDate={formatDateOnlyValue(day.date)}
            />
          )}
          renderDayDetails={(day) => (
            <MailingHistory
              mailings={mailings.filter(
                ({ examDate }) => examDate === formatDateOnlyValue(day.date),
              )}
            />
          )}
          tracking={tracking}
        />
      ) : (
        <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">
          No active deferred session. Activate one in the admin page.
        </p>
      )}
    </main>
  )
}
