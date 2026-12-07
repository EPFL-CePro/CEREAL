import { type Table } from "@tanstack/react-table"

import { type Exam } from "@/types/exam"

const PAGE_SIZES = [10, 20, 30, 40, 50]

// Rows shown, page size and previous / next page
export default function ExamsPagination({ table }: { table: Table<Exam> }) {
  const { pageIndex, pageSize } = table.getState().pagination
  const rowCount = table.getRowModel().rows.length
  const totalRows = table.getRowCount()
  const currentPage = pageIndex + 1
  const totalPages = table.getPageCount()
  const startRow = rowCount === 0 ? 0 : pageIndex * pageSize + 1
  const endRow = rowCount === 0 ? 0 : startRow + rowCount - 1

  return (
    <div className="max-w-4xl ml-auto mr-auto mt-5 flex flex-col gap-4 rounded-[1.75rem] border border-slate-200/80 bg-white px-5 py-4 shadow-[0_18px_50px_-36px_rgba(15,23,42,0.35)] md:flex-row md:items-center md:justify-between">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="text-sm text-slate-500">
          Showing{" "}
          <span className="font-semibold text-slate-800">{startRow}</span> -{" "}
          <span className="font-semibold text-slate-800">{endRow}</span> from{" "}
          <span className="font-semibold text-slate-800">{totalRows}</span>{" "}
          exams
        </div>
        <label className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <span className="font-medium text-slate-500">Rows</span>
          <select
            value={pageSize}
            onChange={(e) => {
              table.setPageSize(Number(e.target.value))
            }}
            className="border-none bg-transparent font-semibold text-slate-800 outline-none"
          >
            {PAGE_SIZES.map((size) => (
              <option key={size} value={size}>
                {size} per page
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex items-center justify-between gap-3 sm:justify-end">
        <div className="rounded-full border border-slate-200 bg-slate-50 px-4 py-2 text-sm font-medium text-slate-600">
          Page <span className="text-slate-900">{currentPage}</span> of{" "}
          <span className="text-slate-900">{Math.max(totalPages, 1)}</span>
        </div>

        <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full text-lg font-semibold transition ${
              !table.getCanPreviousPage()
                ? "cursor-not-allowed text-slate-300"
                : "text-slate-700 hover:bg-slate-100 cursor-pointer"
            }`}
            onClick={() => table.previousPage()}
            disabled={!table.getCanPreviousPage()}
            aria-label="Previous page"
          >
            ‹
          </button>
          <button
            type="button"
            className={`inline-flex h-11 w-11 items-center justify-center rounded-full text-lg font-semibold transition ${
              !table.getCanNextPage()
                ? "cursor-not-allowed text-slate-300"
                : "bg-red-500 text-white hover:bg-red-600 cursor-pointer"
            }`}
            onClick={() => table.nextPage()}
            disabled={!table.getCanNextPage()}
            aria-label="Next page"
          >
            ›
          </button>
        </div>
      </div>
    </div>
  )
}
