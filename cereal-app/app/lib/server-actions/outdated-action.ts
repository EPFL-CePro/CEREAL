import { unstable_isUnrecognizedActionError } from "next/navigation"

type Listener = () => void

let listener: Listener | null = null

/** Registered by <OutdatedActionHandler>, which asks the user to reload with the confirm dialog */
export function onOutdatedAction(newListener: Listener) {
  listener = newListener
  return () => {
    if (listener === newListener) listener = null
  }
}

/**
 * If the error comes from a Server Action that no longer exists (the page is from an older deployment),
 * asks the user to reload the page. Returns true when it handled the error.
 */
export function reloadIfOutdatedAction(error: unknown): boolean {
  if (!unstable_isUnrecognizedActionError(error)) return false
  if (listener) listener()
  else window.location.reload()
  return true
}
