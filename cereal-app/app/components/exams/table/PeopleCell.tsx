import { ClipboardDocumentIcon } from "@heroicons/react/24/outline"
import { toast } from "sonner"

export type Person = {
  key: string | number
  name: string
  email?: string | null
}

const LINK_CLASS =
  "underline decoration-slate-300 decoration-dotted underline-offset-2 hover:text-blue-700 hover:decoration-solid hover:decoration-blue-700"

function CopyEmailButton({ email }: { email: string }) {
  return (
    <button
      type="button"
      // Icon only: the text is in the tooltip and for screen readers
      title={`Copy ${email}`}
      aria-label={`Copy ${email}`}
      onClick={() =>
        navigator.clipboard
          .writeText(email)
          .then(() => toast.success("Email copied"))
          .catch(() => toast.error("Could not copy the email"))
      }
      className="shrink-0 cursor-pointer rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-blue-700"
    >
      <ClipboardDocumentIcon className="size-3.5" aria-hidden="true" />
    </button>
  )
}

// One line per person: name (mailto link when there's an email, cut with "…" when too long) + a button to copy the email
export function PeopleCell({ people }: { people: Person[] }) {
  return (
    <div className="min-w-0 max-w-56 text-sm text-slate-700">
      {people.length === 0 ? (
        "—"
      ) : (
        <ul className="space-y-0.5">
          {people.map((person) => (
            <li key={person.key} className="flex min-w-0 items-center gap-1">
              {person.email ? (
                <>
                  <a
                    href={`mailto:${person.email}`}
                    title={`${person.name} (${person.email})`}
                    className={`min-w-0 truncate ${LINK_CLASS}`}
                  >
                    {person.name}
                  </a>
                  <CopyEmailButton email={person.email} />
                </>
              ) : (
                <span
                  title={person.name}
                  className="min-w-0 truncate italic text-slate-500"
                >
                  {person.name}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
