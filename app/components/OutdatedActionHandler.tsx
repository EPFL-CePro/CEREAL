"use client"

import { useEffect } from "react"

import { useConfirm } from "@/app/components/ui/ConfirmProvider"
import {
  onOutdatedAction,
  reloadIfOutdatedAction,
} from "@/app/lib/server-actions/outdated-action"

const OUTDATED_MESSAGE =
  "CEREAL has been updated. Reload the page to use the new version?\n\nIf you cancel, copy what you typed first: saving won't work until the page is reloaded."

/**
 * Asks the user to reload when a Server Action fails because the app was redeployed.
 * Also catches the ones called without try/catch, which no component handles.
 */
export function OutdatedActionHandler() {
  const confirm = useConfirm()

  useEffect(() => {
    // Several actions can fail at once: only ask once
    let isAsking = false
    const askToReload = async () => {
      if (isAsking) return
      isAsking = true
      const confirmed = await confirm(OUTDATED_MESSAGE)
      isAsking = false
      if (confirmed) window.location.reload()
    }

    const onRejection = (event: PromiseRejectionEvent) => {
      // Handled here: don't report it as an unhandled error in the console
      if (reloadIfOutdatedAction(event.reason)) event.preventDefault()
    }

    const removeListener = onOutdatedAction(askToReload)
    window.addEventListener("unhandledrejection", onRejection)
    return () => {
      removeListener()
      window.removeEventListener("unhandledrejection", onRejection)
    }
  }, [confirm])

  return null
}
