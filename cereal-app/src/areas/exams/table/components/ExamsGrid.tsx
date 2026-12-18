import { MagnifyingGlassIcon } from "@heroicons/react/24/outline"
import { flexRender } from "@tanstack/react-table"

import { type Exam } from "@/areas/exams/shared/types"
import { ColumnFilter } from "@/areas/exams/table/components/ColumnFilter"
import { type ExamTable } from "@/areas/exams/table/components/exam-table-features"

// Headers with sorting and filters, rows of the current page, or an empty state
export default function ExamsGrid({ table }: { table: ExamTable }) {
  const rows = table.getRowModel().rows

  return (
    <div className="relative overflow-hidden rounded-4xl border border-slate-200/80 bg-white shadow-[0_24px_80px_-36px_rgba(15,23,42,0.35)]">
      <div className="overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0">
          <thead className="bg-slate-50/80">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id} className="align-top">
                {headerGroup.headers.map((header) => {
                  const isSorted = header.column.getIsSorted()
                  const canSort = header.column.getCanSort()
                  const canFilter = header.column.getCanFilter()

                  return (
                    <th
                      key={header.id}
                      className={`border-b border-slate-200 px-4 py-4 text-left align-top first:pl-5 last:pr-5 ${
                        header.column.id === "actions"
                          ? "sticky right-0 z-20 bg-slate-50/95 min-[3150px]:static min-[3150px]:bg-transparent"
                          : ""
                      }`}
                    >
                      {!header.isPlaceholder &&
                        (canSort ? (
                          <div className="flex flex-col gap-2.5">
                            <button
                              type="button"
                              onClick={header.column.getToggleSortingHandler()}
                              className="inline-flex items-center gap-2 text-left text-xs font-semibold uppercase tracking-[0.16em] text-slate-500 transition hover:text-slate-900"
                            >
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext(),
                              )}

                              <span
                                aria-hidden="true"
                                className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full border px-1 text-[0.65rem] ${
                                  isSorted
                                    ? "border-primary-200 bg-primary-50 text-primary-600"
                                    : "border-slate-200 bg-white text-slate-400"
                                }`}
                              >
                                {isSorted === "asc" && "▲"}
                                {isSorted === "desc" && "▼"}
                                {!isSorted && "•"}
                              </span>
                            </button>

                            {canFilter && (
                              <ColumnFilter column={header.column} />
                            )}
                          </div>
                        ) : (
                          <div className="text-left text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">
                            {flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                          </div>
                        ))}
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>

          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td
                  colSpan={table.getVisibleLeafColumns().length}
                  className="px-8 py-16"
                >
                  <div className="flex flex-col items-center justify-center rounded-[1.75rem] border border-dashed border-slate-200 bg-slate-50/80 px-6 py-12 text-center">
                    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white shadow-sm">
                      <MagnifyingGlassIcon
                        className="size-8 text-slate-300"
                        strokeWidth={1.8}
                        aria-hidden="true"
                      />
                    </div>
                    <h3 className="mt-5 text-xl font-semibold text-slate-900">
                      No exams match these filters
                    </h3>
                    <p className="mt-2 max-w-md text-sm leading-6 text-slate-500">
                      Try broadening your search or clearing a column filter to
                      bring the hidden rows back into view.
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              rows.map((row, index) => (
                <tr
                  key={row.id}
                  className="group transition hover:bg-primary-50/50"
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={`border-b border-slate-100 px-4 py-3.5 align-middle text-slate-900 first:pl-5 last:pr-5 ${
                        index === rows.length - 1 ? "border-b-0" : ""
                      } ${
                        cell.column.id === "actions"
                          ? "sticky right-0 z-10 bg-white min-[3150px]:static min-[3150px]:bg-transparent"
                          : ""
                      }`}
                    >
                      {flexRender(
                        cell.column.columnDef.cell,
                        cell.getContext(),
                      )}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
