import {
  type ReactTable,
  columnFilteringFeature,
  columnVisibilityFeature,
  createFilteredRowModel,
  createPaginatedRowModel,
  createSortedRowModel,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_datetime,
  sortFn_text,
  tableFeatures,
  filterFn_includesString,
} from "@tanstack/react-table"

import { type Exam } from "@/areas/exams/shared/types"

// Extra settings of a column, read by ColumnFilter (replaces the v8 ColumnMeta augmentation)
export type ExamColumnMeta = {
  filterVariant?: "text" | "select" | "dateRange"
  filterOptions?: { value: string; label: string }[]
}

// TanStack Table v9: the features of the exams table, with their row models.
// Shared by ExamsTable and the components that receive the table (grid, toolbar, pagination, filters).
export const examTableFeatures = tableFeatures({
  columnFilteringFeature,
  columnVisibilityFeature,
  globalFilteringFeature,
  rowPaginationFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  paginatedRowModel: createPaginatedRowModel(),
  sortedRowModel: createSortedRowModel(),
  // Picked automatically: text columns ("alphanumeric" when they contain digits) and Date values.
  // Number columns use the built-in basic sort.
  sortFns: {
    alphanumeric: sortFn_alphanumeric,
    datetime: sortFn_datetime,
    text: sortFn_text,
  },
  filterFns: {
    includesString: filterFn_includesString,
  },
  // Type of `columnDef.meta` in every column of this table
  columnMeta: {} as ExamColumnMeta,
})

export type ExamTableFeatures = typeof examTableFeatures
// The table given by useTable: `table.state` reads the current state during render
export type ExamTable = ReactTable<ExamTableFeatures, Exam>
