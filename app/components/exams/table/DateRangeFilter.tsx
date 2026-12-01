import React from "react"

import { addDays } from "@fullcalendar/core/internal"
import { type Column } from "@tanstack/react-table"
import { DateRangePicker } from "rsuite"

import { formatDateInputValue, parseDateOnly } from "@/app/lib/dates/date-time"

export default function DateRangeColumnFilter<TData>({
  column,
}: {
  column: Column<TData, unknown>
}) {
  const [from, to] = (column.getFilterValue() ?? []) as [string?, string?]
  const value = React.useMemo<[Date, Date] | null>(
    () => (from && to ? [parseDateOnly(from), parseDateOnly(to)] : null),
    [from, to],
  )

  return (
    <DateRangePicker
      value={value}
      onChange={(range) =>
        column.setFilterValue(
          range
            ? [formatDateInputValue(range[0]), formatDateInputValue(range[1])]
            : undefined,
        )
      }
      ranges={[
        {
          label: "Past 30 days",
          value: [addDays(new Date(), -29), new Date()],
        },
        { label: "Next 7 days", value: [new Date(), addDays(new Date(), 6)] },
        { label: "Next 30 days", value: [new Date(), addDays(new Date(), 29)] },
      ]}
      placeholder="Select a date range..."
      placement="bottomStart"
      size="sm"
      block
    />
  )
}
