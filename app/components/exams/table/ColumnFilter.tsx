import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { type Column, type Row } from "@tanstack/react-table"

import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import DateRangeFilter from "@/app/components/exams/table/DateRangeFilter"

export const NONE = "__none__"

export function idEqualsFilter<TData>(
  row: Row<TData>,
  columnId: string,
  selectedValue: unknown,
) {
  if (!selectedValue) return true
  const rowValue = row.getValue(columnId)
  if (selectedValue === NONE) return rowValue === null || rowValue === undefined
  return String(rowValue) === selectedValue
}

export function numberEqualsFilter<TData>(
  row: Row<TData>,
  columnId: string,
  searchValue: unknown,
) {
  const search = String(searchValue ?? "").trim()
  if (!search) return true
  const rowValue = row.getValue(columnId)
  if (rowValue === null || rowValue === undefined) return false
  return Number(rowValue) === Number(search)
}

export function dateRangeFilter<TData>(
  row: Row<TData>,
  columnId: string,
  range: unknown,
) {
  const [from, to] = (range ?? []) as [string?, string?]
  if (!from && !to) return true
  const date = formatDateOnlyValue(
    row.getValue(columnId) as string | Date | null,
  )
  if (!date) return false
  if (from && date < from) return false
  return !(to && date > to);
}

export function ColumnFilter<TData>({
  column,
}: {
  column: Column<TData, unknown>
}) {
  const meta = column.columnDef.meta
  const value = (column.getFilterValue() ?? "") as string

  if (meta?.filterVariant === "select") {
    return (
      <select
        value={value}
        onChange={(e) => column.setFilterValue(e.target.value || undefined)}
        className="h-10 w-full min-w-28 rounded-xl border border-slate-200 bg-white px-2.5 text-sm text-slate-700 shadow-sm outline-none transition focus:border-red-300 focus:ring-4 focus:ring-red-100"
      >
        <option value="">All</option>
        {meta.filterOptions?.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    )
  }
  if (meta?.filterVariant === "dateRange") {
    return <DateRangeFilter column={column} />
  }

  return (
    <label className="group flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 shadow-sm transition focus-within:border-red-300 focus-within:ring-4 focus-within:ring-red-100">
      <MagnifyingGlassIcon
        className="size-4 shrink-0 text-slate-400 transition group-focus-within:text-red-500"
        strokeWidth={2}
        aria-hidden="true"
      />
      <input
        type="text"
        value={value}
        onChange={(e) => column.setFilterValue(e.target.value)}
        placeholder={`Filter ${String(column.columnDef.header).toLowerCase()}...`}
        className="w-full min-w-20 border-none bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400"
      />
    </label>
  )
}
