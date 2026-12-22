"use client"

import { useTransition } from "react"

import { TrashIcon } from "@heroicons/react/24/outline"
import { toast } from "sonner"

import { clearDeferredExamsData } from "@/areas/deferred-exams/sessions/actions"
import { useConfirm } from "@/components/ui/ConfirmProvider"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

const CONFIRM_MESSAGE =
  "All the current deferred exams data will be permanently lost:\n" +
  "- the absences of the students\n" +
  "- their deferred exam registrations\n\n" +
  "The deferred sessions, the certificates on the NAS and the log of the sent emails are kept. The emails to the teachers and to the students can be sent again.\n\n" +
  "This cannot be undone. Do you want to continue?"

export default function ClearDeferredExamsDataButton() {
  const confirm = useConfirm()
  const [isClearing, startClearing] = useTransition()

  async function clear() {
    if (!(await confirm(CONFIRM_MESSAGE, { danger: true }))) return

    startClearing(async () => {
      try {
        const result = await clearDeferredExamsData()
        if (!result.success) {
          toast.error(result.error)
          return
        }
        const { absences, registrations } = result.deleted
        toast.success("Deferred exams data cleared", {
          description: `${absences} absence(s) and ${registrations} registration(s) deleted.`,
        })
      } catch (err) {
        if (reloadIfOutdatedAction(err)) return
        // Unauthorized / Forbidden: thrown by the permission check
        console.error(err)
        toast.error("The deferred exams data could not be cleared.")
      }
    })
  }

  return (
    <button
      className="btn border border-danger-300 bg-white text-danger-700 hover:bg-danger-50 disabled:cursor-not-allowed disabled:opacity-50"
      disabled={isClearing}
      onClick={() => void clear()}
      type="button"
    >
      <TrashIcon className="h-4 w-4" />
      {isClearing ? "Clearing…" : "Clear deferred exams data"}
    </button>
  )
}
