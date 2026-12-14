import * as React from "react"

import Link from "next/link"

import { type ColumnDef, type SortFn } from "@tanstack/react-table"

import {
  dateRangeFilter,
  idEqualsFilter,
  NONE,
  numberEqualsFilter,
} from "@/app/components/exams/table/ColumnFilter"
import {
  type ExamLookups,
  formatTeacherName,
  labelOf,
  teacherNamesOf,
} from "@/app/components/exams/table/exam-labels"
import { type ExamTableFeatures } from "@/app/components/exams/table/exam-table-features"
import {
  type LookupOption,
  LookupSelect,
} from "@/app/components/exams/table/LookupSelect"
import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { formatContact, getContactSearchText } from "@/app/lib/exams/contact"
import { type ExamChanges } from "@/app/lib/exams/schema"
import { type Exam } from "@/types/exam"
import { type ExamStatus } from "@/types/examStatus"
import { type Teacher } from "@/types/teacher"

const COMPACT_INPUT_CLASS =
  "h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-600"

// Sorts an id column by the label of each id (case-insensitive), not by the id itself
const sortByLabel =
  (
    getLabel: (id: unknown) => string | undefined,
  ): SortFn<ExamTableFeatures, Exam> =>
  (rowA, rowB, columnId) =>
    (getLabel(rowA.getValue(columnId))?.toLowerCase() ?? "").localeCompare(
      getLabel(rowB.getValue(columnId))?.toLowerCase() ?? "",
    )

const toFilterOptions = (options: LookupOption[]) =>
  options.map((option) => ({ value: String(option.id), label: option.label }))

// "" when the input is emptied
const toNumberOrNull = (value: string) => (value === "" ? null : Number(value))

type SaveExam = (id: string, changes: ExamChanges) => Promise<void>

// Calls save 700 ms after the last keystroke, instead of on each one
function useDebouncedSave(save: (value: string) => void) {
  const debounceRef = React.useRef<NodeJS.Timeout | null>(null)
  return (value: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current)
    debounceRef.current = setTimeout(() => save(value), 700)
  }
}

type DebouncedInputProps = {
  type: "date" | "number"
  defaultValue: string | number
  className: string
  onSave: (value: string) => void
}

function DebouncedInput({ onSave, ...props }: DebouncedInputProps) {
  const debouncedSave = useDebouncedSave(onSave)
  return <input {...props} onChange={(e) => debouncedSave(e.target.value)} />
}

type RemarkTextareaProps = {
  defaultValue: string
  onSave: (value: string) => void
}

function RemarkTextarea({ defaultValue, onSave }: RemarkTextareaProps) {
  const debouncedSave = useDebouncedSave(onSave)

  return (
    <textarea
      className="min-h-18 w-52 rounded-xl border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
      defaultValue={defaultValue}
      rows={2}
      onChange={(e) => debouncedSave(e.target.value)}
    />
  )
}

type ExamColumnsOptions = {
  // Data shown in the cells
  lookups: ExamLookups
  teachersByCourse: Record<string, Teacher[]>
  examStatus: ExamStatus[]
  // Actions of the cells, handled by ExamsTable
  saveExam: SaveExam
  onOpenDetails: (exam: Exam) => void
  onDelete: (exam: Exam) => void
}

// The columns of the exams table: cell, filter and sorting of each
export function getExamColumns({
  lookups,
  teachersByCourse,
  examStatus,
  saveExam,
  onOpenDetails,
  onDelete,
}: ExamColumnsOptions): ColumnDef<ExamTableFeatures, Exam>[] {
  return [
    {
      accessorKey: "code",
      header: "Code",
      cell: ({ row }) => (
        <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-mono font-semibold tracking-[0.14em] text-red-700">
          {row.original.code}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: "Course",
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[18rem]">
          <div className="flex items-center text-sm font-semibold text-slate-950 md:text-base">
            <span
              className="mr-2 h-2 w-2 shrink-0 rounded-full"
              style={{
                backgroundColor: examStatus.find(
                  (element: ExamStatus) =>
                    element.id === row.original.exam_status_id,
                )?.color,
              }}
            />
            <span className="truncate">{row.original.name}</span>
          </div>
        </div>
      ),
    },
    {
      id: "teachers",
      header: "Teachers",
      // Joined string so that the default text filtering and sorting apply
      accessorFn: (row) => teacherNamesOf(teachersByCourse, row.code).join(","),
      cell: ({ row }) => {
        const teachers = teachersByCourse[row.original.code] ?? []
        if (!teachers.length) {
          return (
            <div className="min-w-0 max-w-56 text-sm text-slate-700">—</div>
          )
        }
        return (
          <div className="min-w-0 max-w-56 text-sm text-slate-700">
            {/* Two teachers can have the same name: keyed by sciper, or by position when it's missing */}
            {teachers.map((teacher, index) => (
              <div key={teacher.sciper ?? index}>
                {formatTeacherName(teacher)}
              </div>
            ))}
          </div>
        )
      },
    },
    {
      id: "contact",
      header: "Contact",
      accessorFn: (row) => getContactSearchText(row.contact),
      cell: ({ row }) => (
        <div className="min-w-0 max-w-[16rem] text-sm text-slate-700">
          <span className="line-clamp-2">
            {formatContact(row.original.contact)}
          </span>
        </div>
      ),
      sortFn: (firstRow, secondRow) =>
        getContactSearchText(firstRow.original.contact).localeCompare(
          getContactSearchText(secondRow.original.contact),
        ),
    },
    {
      accessorKey: "service_level_id",
      header: "Service level",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.service_level_id}
          options={lookups.serviceLevel}
          onSave={(value) =>
            saveExam(row.original.id, { service_level_id: Number(value) })
          }
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.serviceLevel),
      },
      sortFn: sortByLabel((id) => labelOf(lookups.serviceLevel, id)),
    },
    {
      accessorKey: "service_id",
      header: "Service",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.service_id}
          options={lookups.service}
          onSave={(value) =>
            saveExam(row.original.id, { service_id: Number(value) })
          }
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.service),
      },
      sortFn: sortByLabel((id) => labelOf(lookups.service, id)),
    },
    {
      accessorKey: "exam_type_id",
      header: "Exam type",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.exam_type_id}
          options={lookups.examType}
          onSave={(value) =>
            saveExam(row.original.id, { exam_type_id: Number(value) })
          }
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.examType),
      },
      sortFn: sortByLabel((id) => labelOf(lookups.examType, id)),
    },
    {
      accessorKey: "exam_status_id",
      header: "Exam status",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.exam_status_id}
          options={lookups.examStatus}
          onSave={(value) =>
            saveExam(row.original.id, { exam_status_id: Number(value) })
          }
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.examStatus),
      },
      sortFn: sortByLabel((id) => labelOf(lookups.examStatus, id)),
    },
    {
      accessorKey: "exam_date",
      header: "Exam date",
      cell: ({ row }) => (
        <div>
          <DebouncedInput
            type="date"
            defaultValue={formatDateOnlyValue(row.original.exam_date)}
            className={`${COMPACT_INPUT_CLASS} w-34`}
            onSave={(value) =>
              saveExam(row.original.id, { exam_date: value || null })
            }
          />
        </div>
      ),
      meta: { filterVariant: "dateRange" },
      filterFn: dateRangeFilter,
      sortFn: (firstRow, secondRow, columnId) => {
        const examDateA = firstRow.getValue(columnId)
        const examDateB = secondRow.getValue(columnId)

        if (!examDateA && !examDateB) return 0
        if (!examDateA) return 1
        if (!examDateB) return -1

        return (
          new Date(examDateA as string | Date).getTime() -
          new Date(examDateB as string | Date).getTime()
        )
      },
    },
    {
      accessorKey: "exam_semester",
      header: "Semester",
      cell: ({ row }) => (
        <div className="min-w-0">{row.original.exam_semester}</div>
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: [
          { value: "1", label: "1" },
          { value: "2", label: "2" },
        ],
      },
    },
    {
      accessorKey: "nb_students",
      header: "NB Students",
      cell: ({ row }) => (
        <div>
          <DebouncedInput
            type="number"
            defaultValue={
              row.original.nb_students ? row.original.nb_students : ""
            }
            className={`${COMPACT_INPUT_CLASS} w-22`}
            onSave={(value) =>
              saveExam(row.original.id, {
                nb_students: toNumberOrNull(value),
              })
            }
          />
        </div>
      ),
      filterFn: numberEqualsFilter,
    },
    {
      accessorKey: "nb_pages",
      header: "NB Pages",
      cell: ({ row }) => (
        <div>
          <DebouncedInput
            type="number"
            defaultValue={row.original.nb_pages ? row.original.nb_pages : ""}
            className={`${COMPACT_INPUT_CLASS} w-22`}
            onSave={(value) =>
              saveExam(row.original.id, {
                nb_pages: toNumberOrNull(value),
              })
            }
          />
        </div>
      ),
      filterFn: numberEqualsFilter,
    },
    {
      accessorKey: "remark",
      header: "Remark",
      cell: ({ row }) => (
        <RemarkTextarea
          defaultValue={row.original.remark ?? ""}
          onSave={(remark) => saveExam(row.original.id, { remark })}
        />
      ),
    },
    {
      accessorKey: "responsible_id",
      header: "Responsible",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.responsible_id}
          options={lookups.responsible}
          emptyLabel="None"
          className="h-9 max-w-44 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-600"
          onSave={(value) =>
            saveExam(row.original.id, { responsible_id: toNumberOrNull(value) })
          }
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        // "None" finds the exams without a responsible
        filterOptions: [
          { value: NONE, label: "None" },
          ...toFilterOptions(lookups.responsible),
        ],
      },
      sortFn: sortByLabel((id) => labelOf(lookups.responsible, id)),
    },
    {
      accessorKey: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex gap-2">
          <button
            className="rounded-lg border-2 border-blue-500 px-3 py-2 text-sm text-blue-700 transition ease-in-out hover:cursor-pointer hover:border-blue-800 hover:bg-blue-800 hover:text-white"
            onClick={() => onOpenDetails(row.original)}
          >
            More
          </button>
          <button
            className="rounded-lg border-2 border-red-500 px-3 py-2 text-sm text-red-700 transition ease-in-out hover:cursor-pointer hover:border-red-800 hover:bg-red-800 hover:text-white"
            onClick={() => onDelete(row.original)}
          >
            Delete
          </button>
          <Link
            href={`/exams/comments/${row.original.id}`}
            target="_blank"
            className="rounded-lg border-2 border-green-500 px-3 py-2 text-green-700 transition ease-in-out hover:border-green-800 hover:bg-green-800 hover:text-white"
          >
            Comments
          </Link>
        </div>
      ),
      enableSorting: false,
      enableColumnFilter: false,
      enableHiding: false,
    },
  ]
}
