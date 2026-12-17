import { getAllowedExamStatus } from "@/areas/crep/shared/utils/exam-status"

interface LegendProps {
  isAdmin: boolean
}

// As many columns as fit (at least 10rem each): 1 on phones, more on wider screens
export function CalendarLegend({ isAdmin }: LegendProps) {
  return (
    <ul className="grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-x-4 gap-y-2">
      {getAllowedExamStatus(isAdmin).map((status) => (
        <li key={status.value} className="flex items-center gap-2">
          <span
            className="size-4 shrink-0 rounded-sm"
            style={{ backgroundColor: status.fcColor }}
            aria-hidden="true"
          />
          <span className="text-sm">{status.label}</span>
        </li>
      ))}
    </ul>
  )
}
