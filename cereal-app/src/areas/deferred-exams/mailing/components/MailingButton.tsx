"use client"

import { useState } from "react"

import dynamic from "next/dynamic"

import { EnvelopeIcon } from "@heroicons/react/24/outline"

// Loaded on demand: it reads xlsx files, with a heavy library
const MailingModal = dynamic(
  () => import("@/areas/deferred-exams/mailing/components/MailingModal"),
  { ssr: false },
)

// Opens the sending of the convocations to the students of a day
export function MailingButton({
  dayId,
  examDate,
}: {
  dayId: number
  examDate: string // YYYY-MM-DD
}) {
  const [isOpen, setIsOpen] = useState(false)

  return (
    <>
      <button
        className="flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
        type="button"
        onClick={(event) => {
          // The button is inside a <summary>: don't fold the day
          event.preventDefault()
          setIsOpen(true)
        }}
      >
        <EnvelopeIcon className="h-3.5 w-3.5" />
        Send mail to students
      </button>
      {isOpen && (
        <MailingModal
          dayId={dayId}
          examDate={examDate}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  )
}
