// Shown while the page loads the exams: same layout as ExamsTable, so nothing jumps when the table arrives

type SkeletonColumn = {
  header: string
  cell: "badge" | "text" | "input" | "remark" | "actions"
  width: string
}

// Same order and about the same widths as the columns of ExamsTable
const COLUMNS: SkeletonColumn[] = [
  { header: "w-10", cell: "badge", width: "w-20" },
  { header: "w-14", cell: "text", width: "w-44" },
  { header: "w-16", cell: "text", width: "w-32" },
  { header: "w-14", cell: "text", width: "w-40" },
  { header: "w-24", cell: "input", width: "w-28" },
  { header: "w-14", cell: "input", width: "w-24" },
  { header: "w-20", cell: "input", width: "w-24" },
  { header: "w-20", cell: "input", width: "w-24" },
  { header: "w-20", cell: "input", width: "w-[8.5rem]" },
  { header: "w-16", cell: "text", width: "w-4" },
  { header: "w-20", cell: "input", width: "w-[5.5rem]" },
  { header: "w-16", cell: "input", width: "w-[5.5rem]" },
  { header: "w-14", cell: "remark", width: "w-[13rem]" },
  { header: "w-20", cell: "input", width: "w-[11rem]" },
  { header: "w-14", cell: "actions", width: "" },
]

// The default page size of the table
const ROWS = 10

function Bar({ className }: { className: string }) {
  return <div className={`rounded-full bg-slate-200 ${className}`} />
}

function Cell({ column }: { column: SkeletonColumn }) {
  switch (column.cell) {
    case "badge":
      return (
        <div className={`h-7 rounded-full bg-primary-50 ${column.width}`} />
      )
    case "text":
      return <Bar className={`h-3 ${column.width}`} />
    case "input":
      return <div className={`h-9 rounded-xl bg-slate-100 ${column.width}`} />
    case "remark":
      return (
        <div className={`h-[4.5rem] rounded-xl bg-slate-100 ${column.width}`} />
      )
    case "actions":
      return (
        <div className="flex gap-2">
          <div className="h-10 w-16 rounded-lg bg-slate-100" />
          <div className="h-10 w-16 rounded-lg bg-slate-100" />
          <div className="h-10 w-24 rounded-lg bg-slate-100" />
        </div>
      )
  }
}

export default function Loading() {
  return (
    <div
      className="px-4 py-8 md:px-8 md:py-10 lg:px-14"
      role="status"
      aria-label="Loading exams"
    >
      <div className="mx-auto animate-pulse">
        {/* Search, academic year and toolbar */}
        <div className="mb-6 flex flex-col gap-4 px-6 py-5 md:px-8 xl:flex-row xl:items-center">
          <div className="flex w-full min-w-0 flex-col gap-4 lg:flex-row xl:flex-1">
            <div className="flex h-14 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm lg:max-w-xl">
              <div className="h-9 w-9 rounded-xl bg-primary-50" />
              <div className="flex-1 space-y-2">
                <Bar className="h-2 w-14" />
                <Bar className="h-3 w-40" />
              </div>
            </div>

            <div className="flex h-14 min-w-[16rem] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm xl:ml-auto">
              <div className="h-9 w-9 rounded-xl bg-slate-100" />
              <div className="flex-1 space-y-2">
                <Bar className="h-2 w-24" />
                <Bar className="h-3 w-20" />
              </div>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-4">
            <div className="h-10 w-32 rounded-xl bg-slate-200" />
            <div className="h-10 w-28 rounded-xl bg-slate-200" />
            <div className="h-10 w-52 rounded-xl bg-slate-300" />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-[2rem] border border-slate-200/80 bg-white shadow-[0_24px_80px_-36px_rgba(15,23,42,0.35)]">
          <table className="min-w-full border-separate border-spacing-0">
            <thead className="bg-slate-50/80">
              <tr>
                {COLUMNS.map((column, index) => (
                  <th
                    key={index}
                    className="border-b border-slate-200 px-4 py-4 text-left align-top first:pl-5 last:pr-5"
                  >
                    <div className="flex flex-col gap-2.5">
                      <Bar className={`h-3 ${column.header}`} />
                      {column.cell !== "actions" && (
                        <div className="h-9 w-full min-w-16 rounded-xl bg-slate-100" />
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {Array.from({ length: ROWS }, (_, rowIndex) => (
                <tr key={rowIndex}>
                  {COLUMNS.map((column, columnIndex) => (
                    <td
                      key={columnIndex}
                      className={`px-4 py-3.5 align-middle first:pl-5 last:pr-5 ${
                        rowIndex === ROWS - 1 ? "" : "border-b border-slate-100"
                      }`}
                    >
                      <Cell column={column} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="mx-auto mt-5 flex max-w-4xl flex-col gap-4 rounded-[1.75rem] border border-slate-200/80 bg-white px-5 py-4 shadow-[0_18px_50px_-36px_rgba(15,23,42,0.35)] md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <Bar className="h-3 w-40" />
            <div className="h-9 w-36 rounded-2xl bg-slate-100" />
          </div>
          <div className="flex items-center justify-between gap-3 sm:justify-end">
            <div className="h-9 w-28 rounded-full bg-slate-100" />
            <div className="flex gap-2 rounded-full border border-slate-200 p-1">
              <div className="h-11 w-11 rounded-full bg-slate-100" />
              <div className="h-11 w-11 rounded-full bg-primary-100" />
            </div>
          </div>
        </div>
      </div>
      <span className="sr-only">Loading exams...</span>
    </div>
  )
}
