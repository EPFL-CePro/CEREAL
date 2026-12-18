import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { type Column, type FilterFn } from "@tanstack/react-table"

import { type Exam } from "@/areas/exams/shared/types"
import DateRangeFilter from "@/areas/exams/table/components/DateRangeFilter"
import { type ExamTableFeatures } from "@/areas/exams/table/components/exam-table-features"
import { formatDateOnlyValue } from "@/lib/dates/date-time"

export const NONE = "__none__"
const FILTER_BASE =
  "h-10 rounded-xl border border-slate-200 bg-white text-sm font-normal text-slate-700 shadow-sm outline-none transition focus-within:border-primary-300 focus-within:ring-4 focus-within:ring-primary-100"

// Text and select follow the width of the column (set by its header and cells), so short columns stay narrow
const FILTER_WIDTH = {
  text: "w-full min-w-24",
  select: "w-full min-w-24",
  dateRange: "w-44",
} as const

type ExamFilterFn = FilterFn<ExamTableFeatures, Exam>

// Select filter: the exact id, or NONE for the rows without a value
export const idEqualsFilter: ExamFilterFn = (row, columnId, selectedValue) => {
  if (!selectedValue) return true
  const rowValue = row.getValue(columnId)
  if (selectedValue === NONE) return rowValue === null || rowValue === undefined
  return String(rowValue) === selectedValue
}

export const numberEqualsFilter: ExamFilterFn = (
  row,
  columnId,
  searchValue,
) => {
  const search = String(searchValue ?? "").trim()
  if (!search) return true
  const rowValue = row.getValue(columnId)
  if (rowValue === null || rowValue === undefined) return false
  return Number(rowValue) === Number(search)
}

// Date range filter: [from, to] as YYYY-MM-DD, either side optional
export const dateRangeFilter: ExamFilterFn = (row, columnId, range) => {
  const [from, to] = (range ?? []) as [string?, string?]
  if (!from && !to) return true
  const date = formatDateOnlyValue(
    row.getValue(columnId) as string | Date | null,
  )
  if (!date) return false
  if (from && date < from) return false
  return !(to && date > to)
}

export function ColumnFilter({
  column,
}: {
  column: Column<ExamTableFeatures, Exam>
}) {
  const meta = column.columnDef.meta
  const value = (column.getFilterValue() ?? "") as string

  if (meta?.filterVariant === "dateRange") {
    return (
      <div className={`table-date-filter ${FILTER_WIDTH.dateRange}`}>
        <DateRangeFilter column={column} />
      </div>
    )
  }

  if (meta?.filterVariant === "select") {
    return (
      <select
        value={value}
        onChange={(e) => column.setFilterValue(e.target.value || undefined)}
        className={`${FILTER_BASE} ${FILTER_WIDTH.select} px-2.5`}
      >
        <option value="">All</option>
        {meta.filterOptions?.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    )
  }

  return (
    <label
      className={`${FILTER_BASE} ${FILTER_WIDTH.text} group flex items-center gap-2 px-2.5`}
    >
      <MagnifyingGlassIcon
        className="size-4 shrink-0 text-slate-400 transition group-focus-within:text-primary-500"
        strokeWidth={2}
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => column.setFilterValue(e.target.value)}
        // The column name is already in the header, and a longer text would be cut in narrow columns
        placeholder="Filter..."
        className="w-full min-w-0 border-none bg-transparent outline-none placeholder:text-slate-400"
      />
    </label>
  )
}
