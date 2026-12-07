import * as React from "react"

import Link from "next/link"

import { type ColumnDef, type SortingFn } from "@tanstack/react-table"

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
import {
  type LookupOption,
  LookupSelect,
} from "@/app/components/exams/table/LookupSelect"
import {
  updateExamDate,
  updateExamPagesNumber,
  updateExamRemark,
  updateExamResponsible,
  updateExamService,
  updateExamServiceLevel,
  updateExamStatus,
  updateExamStudentsNumber,
  updateExamType,
} from "@/app/lib/database"
import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { formatContact, getContactSearchText } from "@/app/lib/exams/contact"
import { type Exam } from "@/types/exam"
import { type ExamStatus } from "@/types/examStatus"
import { type Teacher } from "@/types/teacher"

const COMPACT_INPUT_CLASS =
  "h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-600"

// Sorts an id column by the label of each id (case-insensitive), not by the id itself
const sortByLabel =
  (getLabel: (id: unknown) => string | undefined): SortingFn<Exam> =>
  (rowA, rowB, columnId) =>
    (getLabel(rowA.getValue(columnId))?.toLowerCase() ?? "").localeCompare(
      getLabel(rowB.getValue(columnId))?.toLowerCase() ?? "",
    )

const toFilterOptions = (options: LookupOption[]) =>
  options.map((option) => ({ value: String(option.id), label: option.label }))

type RemarkTextareaProps = {
  id: string
  initialValue?: string
  onUpdateState: (id: string, updates: Partial<Exam>) => void
}

const RemarkTextarea = React.memo(function RemarkTextarea({
  id,
  initialValue,
  onUpdateState,
}: RemarkTextareaProps) {
  const debounceRef = React.useRef<NodeJS.Timeout | null>(null)

  return (
    <textarea
      className="min-h-18 w-52 rounded-xl border border-slate-200 bg-slate-50 p-2 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-slate-300"
      defaultValue={initialValue || ""}
      rows={2}
      onChange={(e) => {
        const value = e.target.value

        if (debounceRef.current) {
          clearTimeout(debounceRef.current)
        }

        debounceRef.current = setTimeout(async () => {
          await updateExamRemark(id, value)
          onUpdateState(id, { remark: value })
        }, 700)
      }}
    />
  )
})

type ExamColumnsOptions = {
  // Data shown in the cells
  lookups: ExamLookups
  teachersByCourse: Record<string, Teacher[]>
  examStatus: ExamStatus[]
  // Actions of the cells, handled by ExamsTable
  updateExamInState: (id: string, updates: Partial<Exam>) => void
  onOpenDetails: (exam: Exam) => void
  onDelete: (exam: Exam) => void
}

// The columns of the exams table: cell, filter and sorting of each
export function getExamColumns({
  lookups,
  teachersByCourse,
  examStatus,
  updateExamInState,
  onOpenDetails,
  onDelete,
}: ExamColumnsOptions): ColumnDef<Exam>[] {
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
      sortingFn: (firstRow, secondRow) =>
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
          onSave={async (value) => {
            await updateExamServiceLevel(row.original.id, value)
            updateExamInState(row.original.id, {
              service_level_id: Number(value),
            })
          }}
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.serviceLevel),
      },
      sortingFn: sortByLabel((id) => labelOf(lookups.serviceLevel, id)),
    },
    {
      accessorKey: "service_id",
      header: "Service",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.service_id}
          options={lookups.service}
          onSave={async (value) => {
            await updateExamService(row.original.id, value)
            updateExamInState(row.original.id, { service_id: Number(value) })
          }}
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.service),
      },
      sortingFn: sortByLabel((id) => labelOf(lookups.service, id)),
    },
    {
      accessorKey: "exam_type_id",
      header: "Exam type",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.exam_type_id}
          options={lookups.examType}
          onSave={async (value) => {
            await updateExamType(row.original.id, value)
            updateExamInState(row.original.id, {
              exam_type_id: Number(value),
            })
          }}
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.examType),
      },
      sortingFn: sortByLabel((id) => labelOf(lookups.examType, id)),
    },
    {
      accessorKey: "exam_status_id",
      header: "Exam status",
      cell: ({ row }) => (
        <LookupSelect
          value={row.original.exam_status_id}
          options={lookups.examStatus}
          onSave={async (value) => {
            await updateExamStatus(row.original.id, value)
            updateExamInState(row.original.id, {
              exam_status_id: Number(value),
            })
          }}
        />
      ),
      filterFn: idEqualsFilter,
      meta: {
        filterVariant: "select",
        filterOptions: toFilterOptions(lookups.examStatus),
      },
      sortingFn: sortByLabel((id) => labelOf(lookups.examStatus, id)),
    },
    {
      accessorKey: "exam_date",
      header: "Exam date",
      cell: ({ row }) => (
        <div>
          <input
            type="date"
            defaultValue={formatDateOnlyValue(row.original.exam_date)}
            className={`${COMPACT_INPUT_CLASS} w-34`}
            onChange={async (e) => {
              await updateExamDate(row.original.id, e.target.value)
              updateExamInState(row.original.id, {
                exam_date: e.target.value || null,
              })
            }}
          />
        </div>
      ),
      meta: { filterVariant: "dateRange" },
      filterFn: dateRangeFilter,
      sortingFn: (firstRow, secondRow, columnId) => {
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
          <input
            type="number"
            defaultValue={
              row.original.nb_students ? row.original.nb_students : ""
            }
            className={`${COMPACT_INPUT_CLASS} w-22`}
            onChange={async (e) => {
              await updateExamStudentsNumber(row.original.id, e.target.value)
              updateExamInState(row.original.id, {
                nb_students: e.target.value ? Number(e.target.value) : null,
              })
            }}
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
          <input
            type="number"
            defaultValue={row.original.nb_pages ? row.original.nb_pages : ""}
            className={`${COMPACT_INPUT_CLASS} w-22`}
            onChange={async (e) => {
              await updateExamPagesNumber(row.original.id, e.target.value)
              updateExamInState(row.original.id, {
                nb_pages: e.target.value ? Number(e.target.value) : null,
              })
            }}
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
          id={row.original.id}
          initialValue={row.original.remark ? row.original.remark : ""}
          onUpdateState={updateExamInState}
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
          onSave={async (value) => {
            const responsibleId = value ? Number(value) : null
            await updateExamResponsible(row.original.id, responsibleId)
            updateExamInState(row.original.id, {
              responsible_id: responsibleId,
            })
          }}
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
      sortingFn: sortByLabel((id) => labelOf(lookups.responsible, id)),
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
