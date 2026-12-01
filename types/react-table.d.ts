import type { RowDate } from "@tanstack/react-table"

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface ColumnMeta<TData extends RowDate, TValue> {
    filterVariant?: "text" | "select" | "dateRange"
    filterOptions?: { value: string; label: string }[]
  }
}
