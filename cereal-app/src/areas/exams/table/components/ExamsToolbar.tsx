import { useRouter } from "next/navigation"

import {
  ChevronDownIcon,
  FunnelIcon,
  MagnifyingGlassIcon,
  ViewColumnsIcon,
  XMarkIcon,
} from "@heroicons/react/24/outline"

import { type ExamTable } from "@/areas/exams/table/components/exam-table-features"
import ExportMenu, {
  type ExportFormat,
} from "@/areas/exams/table/components/ExportMenu"

// Names shown in the column visibility menu
const COLUMN_LABELS: Record<string, string> = {
  code: "Code",
  name: "Courses",
  teachers: "Teachers",
  contact: "Contact",
  service_level_id: "Service Level",
  service_id: "Service",
  exam_type_id: "Exam Type",
  exam_status_id: "Exam status",
  exam_date: "Exam date",
  exam_semester: "Semester",
  nb_students: "NB Students",
  nb_pages: "NB Pages",
  remark: "Remark",
  responsible_id: "Responsible",
  actions: "Actions",
}

type ExamsToolbarProps = {
  table: ExamTable
  academicYear: string
  academicYears: string[]
  onExport: (format: ExportFormat) => void
}

// Search, academic year, clear filters, columns and export
export default function ExamsToolbar({
  table,
  academicYear,
  academicYears,
  onExport,
}: ExamsToolbarProps) {
  const router = useRouter()
  const { globalFilter, columnFilters } = table.state
  const activeFiltersCount =
    columnFilters.length + (String(globalFilter ?? "").trim() ? 1 : 0)
  const exportCount = table.getPrePaginatedRowModel().rows.length

  return (
    <div className="relative z-40 mb-6 rounded-4xl backdrop-blur">
      <div className="flex flex-col gap-4 px-6 py-5 md:px-8 xl:flex-row xl:items-center">
        <div className="w-full min-w-0 xl:flex-1">
          <div className="flex w-full flex-col gap-4 lg:flex-row">
            <label className="group flex h-14 w-full items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm transition focus-within:border-primary-300 focus-within:ring-4 focus-within:ring-primary-100 lg:max-w-xl">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600 transition group-focus-within:bg-primary-100">
                <MagnifyingGlassIcon
                  className="size-5"
                  strokeWidth={2}
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Search
                </div>
                <input
                  value={globalFilter}
                  onChange={(e) => table.setGlobalFilter(e.target.value)}
                  placeholder="Search an exam..."
                  className="w-full border-none bg-transparent text-sm text-slate-700 outline-none placeholder:text-slate-400 md:text-base"
                />
              </div>
            </label>

            <label className="flex h-14 min-w-[16rem] items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 shadow-sm xl:ml-auto">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <FunnelIcon
                  className="size-5"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="text-[0.7rem] font-semibold uppercase tracking-[0.18em] text-slate-400">
                  Academic year
                </div>
                <select
                  value={academicYear}
                  className="w-full border-none bg-transparent text-sm font-medium text-slate-700 outline-none md:text-base"
                  onChange={(e) => router.push(`/exams/${e.target.value}`)}
                >
                  {academicYears.map((academicYear) => (
                    <option key={academicYear} value={academicYear}>
                      {academicYear}
                    </option>
                  ))}
                </select>
              </div>
            </label>
          </div>
        </div>
        {/* Toolbar */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-4">
          <button
            type="button"
            className="btn btn-secondary h-10 text-nowrap disabled:cursor-default disabled:opacity-50"
            disabled={activeFiltersCount === 0}
            onClick={() => {
              table.resetColumnFilters(true)
              table.setGlobalFilter("")
            }}
          >
            <XMarkIcon className="size-5 shrink-0" aria-hidden="true" />
            Clear filters
            {activeFiltersCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-primary-500 px-1.5 text-xs font-semibold text-white">
                {activeFiltersCount}
              </span>
            )}
          </button>
          <details className="group relative">
            <summary
              className="btn btn-secondary h-10 cursor-pointer list-none text-nowrap [&::-webkit-details-marker]:hidden"
              title="Show or hide columns"
              aria-label="Show or hide columns"
            >
              <ViewColumnsIcon className="size-5 shrink-0" aria-hidden="true" />
              Columns
              <ChevronDownIcon
                className="size-4 shrink-0 transition-transform group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="absolute right-0 z-9999 mt-2 w-56 rounded-xl border border-slate-200 bg-white p-3 shadow-lg">
              <button
                type="button"
                className="mb-2 w-full rounded-lg border border-slate-200 px-2 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-default disabled:text-slate-400 disabled:hover:bg-transparent"
                disabled={table.getIsAllColumnsVisible()}
                onClick={() => table.toggleAllColumnsVisible(true)}
              >
                Show all columns
              </button>
              {table
                .getAllColumns()
                .filter((x) => x.getCanHide())
                .map((column) => (
                  <label
                    key={column.id}
                    className="flex items-center gap-2 py-1 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={column.getIsVisible()}
                      onChange={column.getToggleVisibilityHandler()}
                    />
                    {COLUMN_LABELS[column.id] ?? column.id}
                  </label>
                ))}
            </div>
          </details>
          <ExportMenu
            description={`${exportCount} ${exportCount === 1 ? "exam" : "exams"}, every page, with the table filters`}
            onExport={onExport}
          />
        </div>
      </div>
    </div>
  )
}
