"use client"

import * as React from "react"

import {
  type ColumnDef,
  type ColumnFiltersState,
  type ColumnVisibilityState,
  type SortingState,
  useTable,
} from "@tanstack/react-table"
import { toast } from "sonner"

import { exportExamsToCSV } from "@/app/components/exams/table/csv-export"
import {
  labelOf,
  teacherNamesOf,
} from "@/app/components/exams/table/exam-labels"
import {
  type ExamTableFeatures,
  examTableFeatures,
} from "@/app/components/exams/table/exam-table-features"
import { getExamColumns } from "@/app/components/exams/table/ExamColumns"
import ExamCommentsModal from "@/app/components/exams/table/ExamCommentsModal"
import ExamDetailsModal from "@/app/components/exams/table/ExamDetailsModal"
import ExamsGrid from "@/app/components/exams/table/ExamsGrid"
import ExamsPagination from "@/app/components/exams/table/ExamsPagination"
import ExamsToolbar from "@/app/components/exams/table/ExamsToolbar"
import { useConfirm } from "@/app/components/ui/ConfirmProvider"
import { deleteExam, updateExam } from "@/app/lib/database"
import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { getContactSearchText } from "@/app/lib/exams/contact"
import { type ExamChanges } from "@/app/lib/exams/schema"
import { type ActionResult } from "@/types/actionResult"
import { type Exam } from "@/types/exam"
import { type ExamStatus } from "@/types/examStatus"
import { type ExamType } from "@/types/examType"
import { type GroupUser } from "@/types/groupUser"
import { type Service } from "@/types/service"
import { type ServiceLevel } from "@/types/serviceLevel"
import { type Teacher } from "@/types/teacher"

const COLUMNS_STORAGE_KEY = "cereal.examsTable.columns"

// Other column settings (size, ...) can be added here later
type ColumnPreference = {
  id: string
  visible: boolean
}

interface ExamsTableProps {
  academicYear: string
  initialExams: Exam[]
  serviceLevels: ServiceLevel[]
  services: Service[]
  examTypes: ExamType[]
  examStatus: ExamStatus[]
  academicYears: string[]
  ceproAdminsIT: GroupUser[]
  teachersByCourse: Record<string, Teacher[]>
}

export default function ExamsTable({
  academicYear,
  initialExams,
  serviceLevels,
  services,
  examTypes,
  examStatus,
  academicYears,
  ceproAdminsIT,
  teachersByCourse,
}: ExamsTableProps) {
  const confirm = useConfirm()
  const [globalFilter, setGlobalFilter] = React.useState("") // Plain text searching, searching in the whole table
  const [sorting, setSorting] = React.useState<SortingState>([])
  const [exams, setExams] = React.useState<Exam[]>(initialExams)
  const [selectedExam, setSelectedExam] = React.useState<Exam | null>(null)
  const [commentsExam, setCommentsExam] = React.useState<Exam | null>(null)
  const [columnFilters, setColumnFilters] = React.useState<ColumnFiltersState>(
    [],
  )
  const [columnVisibility, setColumnVisibility] =
    React.useState<ColumnVisibilityState>({})
  const [isColumnVisibilityLoaded, setIsColumnVisibilityLoaded] =
    React.useState(false)
  const [pagination, setPagination] = React.useState({
    pageIndex: 0,
    pageSize: 10,
  })
  // Read by saveExam without recreating it on each change (the remark would lose its focus)
  const examsRef = React.useRef(exams)
  React.useEffect(() => {
    examsRef.current = exams
  }, [exams])

  // Saves the changes in the DB, then in the table (sorting, filters, export, modal)
  const saveExam = React.useCallback(
    async (examId: string, changes: ExamChanges) => {
      const code = examsRef.current.find((exam) => exam.id === examId)?.code

      let result: ActionResult
      try {
        result = await updateExam(examId, changes)
      } catch (error) {
        console.error("Unable to save the exam", { examId, changes }, error)
        result = {
          success: false,
          error: "The change could not be saved, please try again.",
        }
      }
      if (!result.success) {
        toast.error(`${code}: change not saved`, { description: result.error })
        return
      }

      toast.success(`${code}: change saved`)
      setExams((currentExams) =>
        currentExams.map((exam) =>
          exam.id === examId ? { ...exam, ...changes } : exam,
        ),
      )
      setSelectedExam((currentExam) =>
        currentExam?.id === examId
          ? { ...currentExam, ...changes }
          : currentExam,
      )
    },
    [],
  )
  const handleDelete = React.useCallback(
    async (examToDelete: Exam) => {
      const confirmed = await confirm(
        "Are you sure that you want to delete this exam ? This action is irreversible.",
      )
      if (!confirmed) return

      await deleteExam(examToDelete.id)
      setExams((currentExams) =>
        currentExams.filter((exam) => exam.id !== examToDelete.id),
      )
      setSelectedExam((currentExam) =>
        currentExam?.id === examToDelete.id ? null : currentExam,
      )
    },
    [confirm],
  )

  // Restoring the column props chosen by the user
  React.useEffect(() => {
    try {
      const saved = localStorage.getItem(COLUMNS_STORAGE_KEY)
      if (saved) {
        const parsed: unknown = JSON.parse(saved)
        if (Array.isArray(parsed)) {
          const validPreferences = (parsed as ColumnPreference[]).filter(
            (column) =>
              typeof column?.id === "string" &&
              typeof column.visible === "boolean",
          )

          const columnVisibility = Object.fromEntries(
            validPreferences.map((column) => [column.id, column.visible]),
          )

          setColumnVisibility(columnVisibility)
        }
      }
    } catch {
      // localStorage unavailable or corrupted value: keeping every column visible
    }
    setIsColumnVisibilityLoaded(true)
  }, [])

  // The label of each lookup, defined once for the cells, filters, sorting, search and export
  const lookups = React.useMemo(
    () => ({
      serviceLevel: serviceLevels.map((s) => ({ id: s.id, label: s.name })),
      service: services.map((s) => ({ id: s.id, label: s.code })),
      examType: examTypes.map((t) => ({ id: t.id, label: t.code })),
      examStatus: examStatus.map((s) => ({
        id: s.id,
        label: s.code,
        color: s.color,
      })),
      responsible: ceproAdminsIT.map((a) => ({
        id: Number(a.id),
        label: a.display,
      })),
    }),
    [serviceLevels, services, examTypes, examStatus, ceproAdminsIT],
  )

  // UseMemo to prevent render to destroy and recreate all the cells (and make the focus of the remark textarea lost).
  const columns = React.useMemo<ColumnDef<ExamTableFeatures, Exam>[]>(
    () =>
      getExamColumns({
        lookups,
        teachersByCourse,
        saveExam,
        onOpenDetails: setSelectedExam,
        onDelete: handleDelete,
        onOpenComments: setCommentsExam,
      }),
    [lookups, teachersByCourse, saveExam, handleDelete],
  )
  const goToFirstPage = () =>
    setPagination((current) => ({ ...current, pageIndex: 0 }))

  const table = useTable({
    features: examTableFeatures,
    autoResetPageIndex: false,
    data: exams,
    columns,
    // Rows are identified by the exam, not by their position (cells keep their own state)
    getRowId: (exam) => String(exam.id),
    state: {
      globalFilter,
      sorting,
      columnFilters,
      pagination,
      columnVisibility,
    },
    onColumnVisibilityChange: setColumnVisibility,
    onGlobalFilterChange: (updater) => {
      setGlobalFilter(updater)
      goToFirstPage()
    },
    onColumnFiltersChange: (updater) => {
      setColumnFilters(updater)
      goToFirstPage()
    },
    onSortingChange: (updater) => {
      setSorting(updater)
      goToFirstPage()
    },
    onPaginationChange: setPagination,
    globalFilterFn: (row, _columnId, filterValue) => {
      const search = String(filterValue ?? "")
        .trim()
        .toLowerCase()
      if (!search) return true
      const exam = row.original

      // Searched by "contains"
      const texts = [
        exam.name,
        exam.code,
        teacherNamesOf(teachersByCourse, exam.code).join(", "),
        getContactSearchText(exam.contact),
        labelOf(lookups.serviceLevel, exam.service_level_id),
        labelOf(lookups.service, exam.service_id),
        labelOf(lookups.examType, exam.exam_type_id),
        labelOf(lookups.examStatus, exam.exam_status_id),
        labelOf(lookups.responsible, exam.responsible_id),
        // Typing "none" finds the exams without a responsible
        exam.responsible_id === null ? "none" : undefined,
        formatDateOnlyValue(exam.exam_date),
        exam.remark,
      ]
      // Searched by exact value
      const numbers = [exam.exam_semester, exam.nb_students, exam.nb_pages]
      const searchedNumber = Number(search)

      return (
        texts.some((text) => text?.toLowerCase().includes(search)) ||
        (!isNaN(searchedNumber) && numbers.includes(searchedNumber))
      )
    },
  })

  React.useEffect(() => {
    if (!isColumnVisibilityLoaded) return
    try {
      const preferences: ColumnPreference[] = table
        .getAllLeafColumns()
        .map((column) => ({ id: column.id, visible: column.getIsVisible() }))
      localStorage.setItem(COLUMNS_STORAGE_KEY, JSON.stringify(preferences))
    } catch {
      // localStorage unavailable: the choice won't be remembered
    }
  }, [columnVisibility, isColumnVisibilityLoaded, table])

  return (
    <div className="px-4 py-8 md:px-8 md:py-10 lg:px-14">
      <div className="mx-auto">
        <ExamsToolbar
          table={table}
          academicYear={academicYear}
          academicYears={academicYears}
          onExport={() =>
            exportExamsToCSV(
              table.getPrePaginatedRowModel().rows.map((row) => row.original),
              { lookups, teachersByCourse },
            )
          }
        />

        <ExamsGrid table={table} />
        <ExamsPagination table={table} />

        {selectedExam && (
          <ExamDetailsModal
            exam={selectedExam}
            serviceLevels={serviceLevels}
            services={services}
            examTypes={examTypes}
            examStatus={examStatus}
            onClose={() => setSelectedExam(null)}
          />
        )}

        {commentsExam && (
          <ExamCommentsModal
            exam={commentsExam}
            onClose={() => setCommentsExam(null)}
            onCountChange={(count) =>
              setExams((currentExams) =>
                currentExams.map((exam) =>
                  exam.id === commentsExam.id
                    ? { ...exam, comments_count: count }
                    : exam,
                ),
              )
            }
          />
        )}
      </div>
    </div>
  )
}
