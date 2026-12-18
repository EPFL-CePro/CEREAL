import { auth } from "@/auth"
import { stopImpersonation } from "@/lib/auth/impersonation"

const roleLabels = {
  sac: "SAC",
  sae: "SAE",
  crep: "CREP",
  none: "No rights",
}

export async function ImpersonationBanner() {
  const session = await auth()
  const role = session?.user.impersonating
  if (!role) return null

  return (
    <div className="flex items-center justify-center gap-4 bg-primary-600 px-4 py-2 text-sm font-medium text-white">
      <span>Impersonate : {roleLabels[role]}</span>
      <form action={stopImpersonation}>
        <button
          className="rounded-md bg-white px-3 py-1 text-primary-600 hover:cursor-pointer hover:bg-primary-50"
          type="submit"
        >
          Stop
        </button>
      </form>
    </div>
  )
}
