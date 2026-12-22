import { useEffect, useState } from "react"

import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline"

import { previewConvocation } from "@/areas/deferred-exams/mailing/actions"
import { type CheckedMailingRow } from "@/areas/deferred-exams/mailing/types"
import { type TemplateContent } from "@/lib/mail/templates"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

type Loaded = {
  row: CheckedMailingRow
  mail: TemplateContent | null
  error: string | null
}

const navButtonClass =
  "rounded-md border border-slate-300 p-1 enabled:cursor-pointer enabled:hover:bg-slate-50 disabled:opacity-40"

// The email a student will receive, with the previous and next students
export function ConvocationPreview({
  rows,
  previewed,
  onPreview,
}: {
  rows: CheckedMailingRow[] // The ones that can be sent
  previewed: number // Row number
  onPreview: (rowNumber: number) => void
}) {
  const [loaded, setLoaded] = useState<Loaded | null>(null)
  const index = rows.findIndex(({ rowNumber }) => rowNumber === previewed)
  const row = rows[index]

  useEffect(() => {
    // An older answer must not replace the one of the student shown
    let isCurrent = true
    previewConvocation(row.values)
      .then((result) => {
        if (!isCurrent) return
        setLoaded(
          result.success
            ? { row, mail: result.mail, error: null }
            : { row, mail: null, error: result.error },
        )
      })
      .catch((error: unknown) => {
        if (reloadIfOutdatedAction(error) || !isCurrent) return
        console.error(error)
        setLoaded({
          row,
          mail: null,
          error: "The preview could not be loaded.",
        })
      })
    return () => {
      isCurrent = false
    }
  }, [row])

  const current = loaded?.row === row ? loaded : null

  return (
    <section
      aria-label="Email preview"
      className="flex min-h-0 flex-col rounded-md border border-slate-200"
    >
      <div className="flex items-center gap-2 border-b border-slate-200 px-3 py-2 text-sm">
        <h5 className="font-medium">Preview</h5>
        <span className="ml-auto text-slate-500">
          {index + 1} / {rows.length}
        </span>
        <button
          aria-label="Previous student"
          className={navButtonClass}
          disabled={index <= 0}
          onClick={() => onPreview(rows[index - 1].rowNumber)}
          type="button"
        >
          <ChevronLeftIcon className="size-4" />
        </button>
        <button
          aria-label="Next student"
          className={navButtonClass}
          disabled={index >= rows.length - 1}
          onClick={() => onPreview(rows[index + 1].rowNumber)}
          type="button"
        >
          <ChevronRightIcon className="size-4" />
        </button>
      </div>

      <div className="min-h-0 overflow-y-auto p-3 text-sm">
        {!current && <p className="text-slate-500">Loading…</p>}
        {current?.error && <p className="text-danger-700">{current.error}</p>}
        {current?.mail && (
          <>
            <p>
              <span className="text-slate-500">To:</span> {current.mail.to}
            </p>
            {current.mail.cc && (
              <p>
                <span className="text-slate-500">Cc:</span> {current.mail.cc}
              </p>
            )}
            <p className="font-medium">
              <span className="font-normal text-slate-500">Subject:</span>{" "}
              {current.mail.subject}
            </p>
            <p className="mt-3 whitespace-pre-wrap break-words border-t border-slate-100 pt-3">
              {current.mail.body.trim()}
            </p>
          </>
        )}
      </div>
    </section>
  )
}
