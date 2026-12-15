import * as React from "react"

import Link from "next/link"

import {
  ChatBubbleLeftRightIcon,
  ClipboardDocumentIcon,
  InformationCircleIcon,
  TrashIcon,
} from "@heroicons/react/24/outline"
import { type ColumnDef, type SortFn } from "@tanstack/react-table"
import { toast } from "sonner"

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

// Base look shared by the inputs, selects and textarea of the table
const FIELD_CLASS =
  "rounded-xl border border-slate-200 bg-slate-50 text-sm text-slate-600"
const COMPACT_INPUT_CLASS = `${FIELD_CLASS} h-9 px-2.5`
// Without the browser's up/down arrows, which take most of the width
const NUMBER_INPUT_CLASS = `${COMPACT_INPUT_CLASS} w-16 [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none`
const TEXT_CELL_CLASS = "min-w-0 text-sm text-slate-700"
const LINK_CLASS =
  "underline decoration-slate-300 decoration-dotted underline-offset-2 hover:text-blue-700 hover:decoration-solid hover:decoration-blue-700"

const ICON_ACTION_CLASS =
  "inline-flex size-8 cursor-pointer items-center justify-center rounded-lg transition"
// Full class names, so that Tailwind generates them
const ICON_ACTION_COLORS = {
  blue: "text-blue-700 hover:bg-blue-50",
  red: "text-red-700 hover:bg-red-50",
  green: "text-green-700 hover:bg-green-50",
} as const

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

// One line in the table, grows while the user is typing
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

function CopyEmailsButton({ emails }: { emails: string[] }) {
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard
          // "; " is the separator Outlook expects when pasting into the To field
          .writeText(emails.join("; "))
          .then(() => toast.success("Emails copied"))
          .catch(() => toast.error("Could not copy the emails"))
      }
      className="-ml-1 mt-1.5 inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-blue-700"
    >
      <ClipboardDocumentIcon className="size-3.5 shrink-0" aria-hidden="true" />
      {emails.length > 1 ? `Copy ${emails.length} emails` : "Copy email"}
    </button>
  )
}

function TeachersCell({ teachers }: { teachers: Teacher[] }) {
  const emails = teachers.flatMap((teacher) =>
    teacher.email ? [teacher.email] : [],
  )

  return (
    <div className={`${TEXT_CELL_CLASS} max-w-56`}>
      {teachers.length === 0 ? (
        "—"
      ) : (
        <>
          <ul className="space-y-0.5">
            {/* Two teachers can have the same name: keyed by sciper, or by position when it's missing */}
            {teachers.map((teacher, index) => {
              const name = formatTeacherName(teacher)
              return (
                // pl-3 -indent-3: the second line of a long name is indented, so it doesn't look like another teacher
                <li
                  key={teacher.sciper ?? index}
                  className="pl-3 -indent-3"
                  title={teacher.email ? `${name} (${teacher.email})` : name}
                >
                  {teacher.email ? (
                    <a href={`mailto:${teacher.email}`} className={LINK_CLASS}>
                      {name}
                    </a>
                  ) : (
                    <span className="italic text-slate-500">{name}</span>
                  )}
                </li>
              )
            })}
          </ul>
          {emails.length > 0 && <CopyEmailsButton emails={emails} />}
        </>
      )}
    </div>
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
        <span className="inline-flex rounded-full border border-red-200 bg-red-50 px-2 py-1 text-xs font-mono font-semibold tracking-wide text-red-700">
          {row.original.code}
        </span>
      ),
    },
    {
      accessorKey: "name",
      header: "Course",
      cell: ({ row }) => (
        <div className="flex min-w-0 max-w-56 items-center gap-2 text-sm font-semibold text-slate-950 md:text-base">
          <span
            className="size-2 shrink-0 rounded-full"
            style={{
              backgroundColor: examStatus.find(
                (status) => status.id === row.original.exam_status_id,
              )?.color,
            }}
          />
          <span className="truncate" title={row.original.name}>
            {row.original.name}
          </span>
        </div>
      ),
    },
    {
      id: "teachers",
      header: "Teachers",
      // Joined string so that the default text filtering and sorting apply
      accessorFn: (row) => teacherNamesOf(teachersByCourse, row.code).join(","),
      cell: ({ row }) => (
        <TeachersCell teachers={teachersByCourse[row.original.code] ?? []} />
      ),
    },
    {
      id: "contact",
      header: "Contact",
      accessorFn: (row) => getContactSearchText(row.contact),
      cell: ({ row }) => {
        const contact = formatContact(row.original.contact)
        return (
          <div
            className={`${TEXT_CELL_CLASS} max-w-[12rem] line-clamp-2`}
            title={contact}
          >
            {contact}
          </div>
        )
      },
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
      header: "Type",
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
      header: "Status",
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
      header: "Date",
      cell: ({ row }) => (
        <DebouncedInput
          type="date"
          defaultValue={formatDateOnlyValue(row.original.exam_date)}
          className={`${COMPACT_INPUT_CLASS} w-34`}
          onSave={(value) =>
            saveExam(row.original.id, { exam_date: value || null })
          }
        />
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
      cell: ({ row }) => row.original.exam_semester,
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
      header: "Students",
      cell: ({ row }) => (
        <DebouncedInput
          type="number"
          defaultValue={row.original.nb_students || ""}
          className={NUMBER_INPUT_CLASS}
          onSave={(value) =>
            saveExam(row.original.id, { nb_students: toNumberOrNull(value) })
          }
        />
      ),
      filterFn: numberEqualsFilter,
    },
    {
      accessorKey: "nb_pages",
      header: "Pages",
      cell: ({ row }) => (
        <DebouncedInput
          type="number"
          defaultValue={row.original.nb_pages || ""}
          className={NUMBER_INPUT_CLASS}
          onSave={(value) =>
            saveExam(row.original.id, { nb_pages: toNumberOrNull(value) })
          }
        />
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
          className={`${COMPACT_INPUT_CLASS} max-w-44`}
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
        <div className="flex gap-1">
          <button
            type="button"
            title="More details"
            aria-label="More details"
            className={`${ICON_ACTION_CLASS} ${ICON_ACTION_COLORS.blue}`}
            onClick={() => onOpenDetails(row.original)}
          >
            <InformationCircleIcon className="size-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            title="Delete exam"
            aria-label="Delete exam"
            className={`${ICON_ACTION_CLASS} ${ICON_ACTION_COLORS.red}`}
            onClick={() => onDelete(row.original)}
          >
            <TrashIcon className="size-5" aria-hidden="true" />
          </button>
          <Link
            href={`/exams/comments/${row.original.id}`}
            target="_blank"
            title="Comments (new tab)"
            aria-label="Comments (opens in a new tab)"
            className={`${ICON_ACTION_CLASS} ${ICON_ACTION_COLORS.green}`}
          >
            <ChatBubbleLeftRightIcon className="size-5" aria-hidden="true" />
          </Link>
        </div>
      ),
      enableSorting: false,
      enableColumnFilter: false,
      enableHiding: false,
    },
  ]
}
