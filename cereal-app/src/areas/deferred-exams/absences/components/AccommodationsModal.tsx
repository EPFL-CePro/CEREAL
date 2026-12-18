"use client"

import { useEffect, useState } from "react"

import { toast } from "sonner"

import {
  type AbsenceAccommodations,
  getAbsenceAccommodations,
  saveSaeAccommodations,
} from "@/areas/deferred-exams/absences/sae-actions"
import { type Absence } from "@/areas/deferred-exams/absences/types/absence"
import {
  getInitialSaeForm,
  parsePercentInput,
  type SaeForm,
  THIRD_TIME_INPUT,
} from "@/areas/deferred-exams/absences/utils/sae-form"
import { AccommodationBadges } from "@/areas/deferred-exams/shared/components/AccommodationBadges"
import TabletAnswer from "@/areas/deferred-exams/shared/components/TabletAnswer"
import Callout from "@/components/ui/Callout"
import { parseDateOnly } from "@/lib/dates/date-time"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

type Props = {
  absence: Absence
  onClose: () => void
  onSaved: () => void | Promise<void>
}

function dateToString(date: Date | string) {
  const value = typeof date === "string" ? parseDateOnly(date) : date
  return value.toLocaleDateString("fr-FR")
}

// The BO file writes the line breaks of the decisions as "[br]"
function formatDecision(text: string) {
  return text.replaceAll("[br]", "\n")
}

function PercentField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (value: string) => void
}) {
  const isValid = parsePercentInput(value).valid

  return (
    <div className="grid gap-1">
      <label className="font-medium text-slate-950" htmlFor={id}>
        {label}
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input
          aria-invalid={!isValid}
          className={`h-9 w-28 rounded-md border px-2 ${isValid ? "border-slate-300" : "border-danger-500"}`}
          id={id}
          inputMode="decimal"
          onChange={(event) => onChange(event.currentTarget.value)}
          placeholder="None"
          value={value}
        />
        <span>%</span>
        <button
          className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:cursor-pointer hover:bg-slate-50"
          onClick={() => onChange(THIRD_TIME_INPUT)}
          type="button"
        >
          Third time
        </button>
        <button
          className="rounded-md border border-slate-300 px-2 py-1 text-xs hover:cursor-pointer hover:bg-slate-50"
          onClick={() => onChange("")}
          type="button"
        >
          None
        </button>
      </div>
      {!isValid && (
        <p className="text-xs text-danger-700">
          A percent over 0 and at most 100, with 2 decimals at most.
        </p>
      )}
    </div>
  )
}

function DecisionTexts({ decisions }: { decisions: string[] | null }) {
  if (decisions === null) {
    return <p className="text-slate-500">No BO file uploaded.</p>
  }
  if (decisions.length === 0) {
    return (
      <p className="text-slate-500">
        No decision of the commission in the BO file.
      </p>
    )
  }
  return (
    <div className="grid gap-2">
      {decisions.map((decision) => (
        <p
          className="whitespace-pre-wrap rounded-md bg-slate-50 px-3 py-2"
          key={decision}
        >
          {formatDecision(decision)}
        </p>
      ))}
    </div>
  )
}

function Source({ details }: { details: AbsenceAccommodations }) {
  const { reviewedAt } = details.saeDecision
  if (reviewedAt !== null) {
    return (
      <Callout type="success">
        Entered by the SAE on {dateToString(reviewedAt)}: it replaces the
        automatic analysis.
      </Callout>
    )
  }
  const isToReview =
    details.analysis?.status !== "known" ||
    details.registrations.some(({ display }) => display.status === "to_review")
  if (isToReview) {
    return (
      <Callout type="warning" title="To review">
        The decision could not be read automatically, or the rights may end
        before the deferred exam. Please check it and save the accommodations
        below.
      </Callout>
    )
  }
  return <Callout>Detected automatically, normally reliable.</Callout>
}

// Accommodations of an absence: what was found, and the correction of the SAE
export default function AccommodationsModal({
  absence,
  onClose,
  onSaved,
}: Props) {
  const [details, setDetails] = useState<AbsenceAccommodations | null>(null)
  const [form, setForm] = useState<SaeForm | null>(null)
  const [loadError, setLoadError] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    getAbsenceAccommodations(Number(absence.id))
      .then((loaded) => {
        setDetails(loaded)
        setForm(getInitialSaeForm(loaded))
      })
      .catch((error) => {
        if (reloadIfOutdatedAction(error)) return
        console.error(error)
        setLoadError(true)
      })
  }, [absence.id])

  const extraTime = parsePercentInput(form?.extraTime ?? "")
  const breaksCap = parsePercentInput(form?.breaksCap ?? "")
  const canSubmit =
    details !== null &&
    form !== null &&
    extraTime.valid &&
    breaksCap.valid &&
    details.registrations.every(({ id }) => form.tablets[id] !== undefined)

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit || !details || !form) return
    if (!extraTime.valid || !breaksCap.valid) return

    setIsSubmitting(true)
    try {
      await saveSaeAccommodations(details.absenceId, {
        extraTimePercent: extraTime.value,
        breaksCapPercent: breaksCap.value,
        tablets: details.registrations.map(({ id }) => ({
          registrationId: id,
          tabletRequested: form.tablets[id],
        })),
      })
      toast.success("The accommodations have been saved.")
      await onSaved()
    } catch (error) {
      if (reloadIfOutdatedAction(error)) return
      console.error(error)
      toast.error("Unable to save the accommodations.")
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4"
      role="presentation"
    >
      <form
        aria-labelledby="accommodations-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-lg bg-white p-6 shadow-xl"
        onSubmit={handleSubmit}
        role="dialog"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2
            className="text-lg font-semibold text-slate-950"
            id="accommodations-title"
          >
            Accommodations of {absence.first_name} {absence.last_name} (
            {absence.sciper})
          </h2>
          <button
            aria-label="Close"
            className="rounded-md px-2 py-1 text-xl leading-none text-slate-400 hover:cursor-pointer hover:bg-slate-100 hover:text-slate-700"
            onClick={onClose}
            type="button"
          >
            x
          </button>
        </div>

        {loadError && (
          <Callout type="error">Unable to load the accommodations.</Callout>
        )}
        {!loadError && (!details || !form) && (
          <p className="text-sm text-slate-500">Loading...</p>
        )}
        {details && form && (
          <div className="grid gap-5 overflow-y-auto text-sm text-slate-700">
            <section className="grid gap-2">
              <h3 className="font-medium text-slate-950">
                Decision of the commission
              </h3>
              <DecisionTexts decisions={details.decisions} />
            </section>

            <section className="grid gap-2">
              <h3 className="font-medium text-slate-950">Result</h3>
              <Source details={details} />
              {details.registrations.length > 0 && (
                <table className="w-full overflow-hidden rounded-md border border-gray-200 text-xs">
                  <thead className="bg-gray-100 text-left font-semibold text-gray-600">
                    <tr>
                      <th className="px-3 py-2">Course code</th>
                      <th className="px-3 py-2">Course name</th>
                      <th className="px-3 py-2">Deferred exam</th>
                      <th className="px-3 py-2">Accommodations</th>
                      <th className="px-3 py-2">Tablet needed?</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {details.registrations.map((registration) => (
                      <tr key={registration.id}>
                        <td className="whitespace-nowrap px-3 py-2 font-medium text-gray-900">
                          {registration.exam_code}
                        </td>
                        <td className="px-3 py-2">{registration.exam_name}</td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {registration.deferredExamDate
                            ? dateToString(registration.deferredExamDate)
                            : "Not planned yet"}
                        </td>
                        <td className="px-3 py-2">
                          <AccommodationBadges display={registration.display} />
                        </td>
                        <td className="px-3 py-2">
                          <TabletAnswer
                            examName={registration.exam_name}
                            name={`sae-tablet-${registration.id}`}
                            onChange={(answer) =>
                              setForm({
                                ...form,
                                tablets: {
                                  ...form.tablets,
                                  [registration.id]: answer,
                                },
                              })
                            }
                            value={form.tablets[registration.id]}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </section>

            <section className="grid gap-3">
              <h3 className="font-medium text-slate-950">
                Correction by the SAE
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                <PercentField
                  id="sae-extra-time"
                  label="Extra time"
                  onChange={(value) => setForm({ ...form, extraTime: value })}
                  value={form.extraTime}
                />
                <PercentField
                  id="sae-breaks-cap"
                  label="Breaks compensated, up to"
                  onChange={(value) => setForm({ ...form, breaksCap: value })}
                  value={form.breaksCap}
                />
              </div>
              <p className="rounded-md bg-amber-50 px-3 py-2 text-amber-800">
                Saving replaces the automatic analysis for all the deferred
                exams of this absence. A tablet answer is needed for each exam.
              </p>
            </section>
          </div>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <button
            className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:cursor-pointer hover:bg-slate-50"
            onClick={onClose}
            type="button"
          >
            Cancel
          </button>
          <button
            className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:cursor-pointer hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-primary-300"
            disabled={!canSubmit || isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
    </div>
  )
}
