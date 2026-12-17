import { type AbsenceAccommodations } from "@/areas/deferred-exams/absences/sae-actions"
import { THIRD_TIME_PERCENT } from "@/areas/deferred-exams/shared/utils/commission-decision"

/* Values of the form where the SAE corrects the accommodations of an absence.
The percents are kept as typed: an empty field means "no right". */
export type SaeForm = {
  extraTime: string
  breaksCap: string
  tablets: Record<number, boolean> // Answer for each registration id
}

export const THIRD_TIME_INPUT = String(THIRD_TIME_PERCENT)

export function percentToInput(value: number | null): string {
  return value === null ? "" : String(value)
}

/* "33,33" or "33.33" => 33.33, "" => null (no right). Same rules as the
server: over 0, at most 100, 2 decimals at most. */
export function parsePercentInput(
  text: string,
): { valid: true; value: number | null } | { valid: false } {
  const normalized = text.trim().replace(",", ".")
  if (normalized === "") return { valid: true, value: null }
  if (!/^\d{1,3}(\.\d{1,2})?$/.test(normalized)) return { valid: false }

  const value = Number(normalized)
  if (value <= 0 || value > 100) return { valid: false }
  return { valid: true, value }
}

function getFormSource({ saeDecision, analysis }: AbsenceAccommodations) {
  if (saeDecision.reviewedAt !== null) return saeDecision
  if (analysis?.status === "known") return analysis.accommodations
  return null
}

/* The form starts from the decision of the SAE when there is one, else from
the analysis of the BO file when it could be read, else empty. */
export function getInitialSaeForm(details: AbsenceAccommodations): SaeForm {
  const source = getFormSource(details)

  const tablets: Record<number, boolean> = {}
  for (const registration of details.registrations) {
    if (registration.tablet_requested !== null) {
      tablets[registration.id] = registration.tablet_requested
    }
  }

  return {
    extraTime: percentToInput(source?.extraTimePercent ?? null),
    breaksCap: percentToInput(source?.breaksCapPercent ?? null),
    tablets,
  }
}
