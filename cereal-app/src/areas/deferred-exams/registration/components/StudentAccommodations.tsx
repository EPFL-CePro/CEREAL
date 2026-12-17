import React from "react"

import { type Accommodations } from "@/areas/deferred-exams/shared/utils/commission-decision"
import Callout from "@/components/ui/Callout"

// "2026-07-20" => "20.07.2026", read as text to avoid any time zone shift
function formatDate(date: string): string {
  const [year, month, day] = date.split("-")
  return `${day}.${month}.${year}`
}

// The rights of the commission decision of the student, at registration
export default function StudentAccommodations({
  accommodations,
}: {
  accommodations: Accommodations
}) {
  const { extraTimePercent, breaksCapPercent, tablet, validUntil } =
    accommodations

  return (
    <Callout title="Your accommodations">
      <p>
        According to the decision of the commission, these accommodations apply
        to your deferred exams:
      </p>
      <ul className="my-1 list-disc pl-5">
        {extraTimePercent !== null && (
          <li>Extra time: +{extraTimePercent}% of the exam duration</li>
        )}
        {breaksCapPercent !== null && (
          <li>
            Breaks compensated at the end of the exam, up to {breaksCapPercent}%
            of the exam duration
          </li>
        )}
        {tablet && <li>Use of a tablet</li>}
      </ul>
      {validUntil !== null && <p>Valid until {formatDate(validUntil)}.</p>}
      <p>
        You do not need to inform your teachers: they will be organised for your
        deferred exams. If something is wrong, please contact the SAE.
      </p>
    </Callout>
  )
}
