import React from "react"

import { type Column } from "@tanstack/react-table"
import { DateRangePicker } from "rsuite"

import { type Exam } from "@/areas/exams/shared/types"
import { type ExamTableFeatures } from "@/areas/exams/table/components/exam-table-features"
import {
  addDays,
  formatDateInputValue,
  parseDateOnly,
} from "@/lib/dates/date-time"

type PickerValue = [Date, Date] | null

const isValidDate = (value: unknown): value is Date =>
  value instanceof Date && !Number.isNaN(value.getTime())

const toFilterRange = (range: PickerValue): [string, string] | undefined =>
  range && isValidDate(range[0]) && isValidDate(range[1])
    ? [formatDateInputValue(range[0]), formatDateInputValue(range[1])]
    : undefined

// A column of the exams table: its features give the column getFilterValue / setFilterValue
export default function DateRangeFilter({
  column,
}: {
  column: Column<ExamTableFeatures, Exam>
}) {
  const [from, to] = (column.getFilterValue() ?? []) as [string?, string?]
  const [pickerValue, setPickerValue] = React.useState<PickerValue>(() =>
    from && to ? [parseDateOnly(from), parseDateOnly(to)] : null,
  )

  // Follows filter changes made outside the picker, without overwriting what is being typed
  const [previousFilter, setPreviousFilter] = React.useState({ from, to })
  if (previousFilter.from !== from || previousFilter.to !== to) {
    setPreviousFilter({ from, to })
    const currentRange = toFilterRange(pickerValue)
    const isSameRange =
      (currentRange?.[0] === from && currentRange?.[1] === to) ||
      (!currentRange && !from && !to)
    if (!isSameRange) {
      setPickerValue(
        from && to ? [parseDateOnly(from), parseDateOnly(to)] : null,
      )
    }
  }

  const handleChange = (range: PickerValue) => {
    setPickerValue(range)
    if (!range) {
      column.setFilterValue(undefined)
      return
    }
    const filterRange = toFilterRange(range)
    if (filterRange) column.setFilterValue(filterRange)
  }

  return (
    <DateRangePicker
      value={pickerValue}
      onChange={handleChange}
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
      block
    />
  )
}
