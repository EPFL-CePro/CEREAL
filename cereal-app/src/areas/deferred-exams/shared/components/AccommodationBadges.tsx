import { ExclamationTriangleIcon } from "@heroicons/react/20/solid"

import { type AccommodationDisplay } from "@/areas/deferred-exams/shared/utils/accommodation-display"

const BADGE =
  "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium"

// Accommodations of a student for one deferred exam, as small badges
export function AccommodationBadges({
  display,
}: {
  display: AccommodationDisplay
}) {
  if (display.status === "to_review") {
    return (
      <span
        className={`${BADGE} border border-orange-500 bg-orange-50 text-orange-800`}
      >
        <ExclamationTriangleIcon className="size-3.5" aria-hidden="true" />
        To review
      </span>
    )
  }

  if (display.badges.length === 0) {
    return <span className="text-xs text-gray-400">None</span>
  }

  return (
    <span className="inline-flex flex-wrap gap-1">
      {display.badges.map((badge) => (
        <span key={badge} className={`${BADGE} bg-indigo-100 text-indigo-800`}>
          {badge}
        </span>
      ))}
    </span>
  )
}
