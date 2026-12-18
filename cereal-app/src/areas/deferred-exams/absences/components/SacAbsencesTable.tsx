"use client"

import { useEffect, useMemo, useRef, useState } from "react"

import { ExclamationTriangleIcon } from "@heroicons/react/20/solid"
import {
  type ColumnDef,
  type SortingState,
  columnFilteringFeature,
  createFilteredRowModel,
  createSortedRowModel,
  flexRender,
  globalFilteringFeature,
  rowSortingFeature,
  sortFn_alphanumeric,
  sortFn_text,
  tableFeatures,
  useTable,
} from "@tanstack/react-table"
import { toast } from "sonner"

import AccommodationsModal from "@/areas/deferred-exams/absences/components/AccommodationsModal"
import TreatAbsenceModal from "@/areas/deferred-exams/absences/components/TreatAbsenceModal"
import { getAbsenceIdsToReview } from "@/areas/deferred-exams/absences/sae-actions"
import { type Absence } from "@/areas/deferred-exams/absences/types/absence"
import {
  exportAbsences,
  type ExportMode,
} from "@/areas/deferred-exams/absences/utils/export-absences"
import { formatExamSchedule } from "@/areas/deferred-exams/absences/utils/format-exam-schedule"
import { SacStatusBadge } from "@/areas/deferred-exams/shared/components/SacStatusBadge"
import {
  getAllAbsences,
  updateAbsenceComment,
  updateRegistrationIsaHasGrade,
  updateRegistrationSacRemark,
} from "@/areas/deferred-exams/shared/database"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

// Each table declares the features it uses, with their row models.
// columnFilteringFeature is required by global filtering.
const absenceTableFeatures = tableFeatures({
  columnFilteringFeature,
  globalFilteringFeature,
  rowSortingFeature,
  filteredRowModel: createFilteredRowModel(),
  sortedRowModel: createSortedRowModel(),
  // Picked automatically for text columns ("alphanumeric" when the text contains digits).
  // Number and date columns (stored as timestamps) use the built-in basic sort.
  sortFns: { alphanumeric: sortFn_alphanumeric, text: sortFn_text },
})

/* canTreat: the SAC treats the medical certificates.
canManageAccommodations: the SAE checks the accommodations (the SAC does not
see them). */
export function SacAbsencesTable({
  canTreat,
  canManageAccommodations,
}: {
  canTreat: boolean
  canManageAccommodations: boolean
}) {
  const [absences, setAbsences] = useState<Absence[] | null>(null)
  const [globalFilter, setGlobalFilter] = useState("")
  const [sorting, setSorting] = useState<SortingState>([])
  const [exportMode, setExportMode] = useState<ExportMode>("all")
  const [isExporting, setIsExporting] = useState(false)
  const [treatingAbsence, setTreatingAbsence] = useState<Absence | null>(null)
  // Absences whose accommodations must be reviewed by the SAE
  const [idsToReview, setIdsToReview] = useState<Set<string>>(new Set())
  const [accommodationsAbsence, setAccommodationsAbsence] =
    useState<Absence | null>(null)

  async function loadAbsences() {
    setAbsences(await getAllAbsences())
  }

  async function loadIdsToReview() {
    if (!canManageAccommodations) return
    try {
      const ids = await getAbsenceIdsToReview()
      setIdsToReview(new Set(ids.map(String)))
    } catch (error) {
      if (reloadIfOutdatedAction(error)) return
      console.error(error)
      toast.error("Unable to load the accommodations to review.")
    }
  }

  useEffect(() => {
    loadAbsences()
    loadIdsToReview()
  }, [])

  async function handleExport() {
    setIsExporting(true)
    try {
      // Refetch so that checkboxes/remarks edited in the table are taken into account
      const freshAbsences = await getAllAbsences()
      if (!(await exportAbsences(freshAbsences, exportMode))) {
        toast.info("Nothing to export.")
      }
    } finally {
      setIsExporting(false)
    }
  }

  function dateToString(date: Date | string) {
    return new Date(date).toLocaleDateString("fr-FR")
  }
  function BooleanCheckbox({
    defaultValue,
    absenceId,
    onUpdate,
  }: {
    defaultValue: boolean
    absenceId: string
    onUpdate: (absenceId: string, value: boolean) => Promise<void>
  }) {
    return (
      <input
        type="checkbox"
        defaultChecked={defaultValue}
        disabled={!canTreat}
        className="h-4 w-4 cursor-pointer rounded border-gray-300 accent-green-600 disabled:cursor-default"
        onChange={(event) => onUpdate(absenceId, event.target.checked)}
      />
    )
  }

  function TextareaRemarks({
    defaultValue,
    id,
    onChange,
  }: {
    defaultValue: string
    id: string
    onChange: (id: string, value: string) => Promise<void>
  }) {
    const logTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

    useEffect(() => {
      return () => {
        if (logTimeoutRef.current) {
          clearTimeout(logTimeoutRef.current)
        }
      }
    }, [])

    if (!canTreat) {
      return (
        <p className="w-full min-w-48 whitespace-pre-wrap text-gray-700">
          {defaultValue}
        </p>
      )
    }

    return (
      <textarea
        className="w-full min-w-48"
        defaultValue={defaultValue}
        onChange={(e) => {
          const value = e.currentTarget.value

          if (logTimeoutRef.current) {
            clearTimeout(logTimeoutRef.current)
          }

          logTimeoutRef.current = setTimeout(() => {
            onChange(id, value)
          }, 1200)
        }}
      />
    )
  }

  // Accommodations only matter for the deferred exams
  function AccommodationsButton({ absence }: { absence: Absence }) {
    if (absence.deferred_exam_registrations.length === 0) {
      return <span className="text-gray-400">—</span>
    }

    if (idsToReview.has(String(absence.id))) {
      return (
        <button
          type="button"
          onClick={() => setAccommodationsAbsence(absence)}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-orange-500 px-3 py-1.5 text-xs font-medium text-white hover:cursor-pointer hover:bg-orange-600"
        >
          <ExclamationTriangleIcon className="size-4" aria-hidden="true" />
          Accommodations
        </button>
      )
    }

    return (
      <button
        type="button"
        onClick={() => setAccommodationsAbsence(absence)}
        className="whitespace-nowrap rounded-md border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:cursor-pointer hover:bg-gray-50"
      >
        Accommodations
      </button>
    )
  }

  function getAbsenceSearchText(absence: Absence) {
    const deferredExams = absence.deferred_exam_registrations.flatMap(
      (exam) => [
        exam.exam_code,
        exam.exam_name,
        formatExamSchedule(exam),
        exam.sac_remark,
      ],
    )

    return [
      absence.sciper,
      absence.first_name,
      absence.last_name,
      dateToString(absence.certificate_date_from),
      dateToString(absence.certificate_date_to),
      absence.certificate_file_name,
      absence.comment,
      dateToString(absence.created_at),
      ...deferredExams,
    ]
      .join(" ")
      .toLowerCase()
  }

  const columns = useMemo<ColumnDef<typeof absenceTableFeatures, Absence>[]>(
    () => [
      {
        accessorKey: "sciper",
        header: "Sciper",
      },
      {
        accessorKey: "first_name",
        header: "First name",
      },
      {
        accessorKey: "last_name",
        header: "Last name",
      },
      {
        id: "certificate_date_from",
        accessorFn: (absence) =>
          new Date(absence.certificate_date_from).getTime(),
        header: "Begin date",
      },
      {
        id: "certificate_date_to",
        accessorFn: (absence) =>
          new Date(absence.certificate_date_to).getTime(),
        header: "Ending date",
      },
      ...(canTreat
        ? [
            {
              accessorKey: "certificate_file_name",
              header: "Certificate file",
            },
          ]
        : []),
      {
        accessorKey: "comment",
        header: "Comment",
      },
      {
        accessorKey: "sac_status",
        header: "Accepted",
      },
      {
        id: "created_at",
        accessorFn: (absence) => new Date(absence.created_at).getTime(),
        header: "Created on",
      },
      ...(canManageAccommodations
        ? [
            {
              // Sorted with the absences to review first, then the others,
              // then the absences without deferred exam
              id: "accommodations",
              accessorFn: (absence: Absence) => {
                if (absence.deferred_exam_registrations.length === 0) return 2
                return idsToReview.has(String(absence.id)) ? 0 : 1
              },
              header: "Accommodations",
            },
          ]
        : []),
      {
        id: "deferred_exam_registrations",
        accessorFn: (absence) => absence.deferred_exam_registrations.length,
        header: "Diff exams",
      },
    ],
    [canTreat, canManageAccommodations, idsToReview],
  )

  const table = useTable({
    features: absenceTableFeatures,
    data: absences ?? [],
    columns,
    state: {
      globalFilter,
      sorting,
    },
    onGlobalFilterChange: setGlobalFilter,
    onSortingChange: setSorting,
    globalFilterFn: (row, _columnId, filterValue) => {
      const search = String(filterValue ?? "")
        .trim()
        .toLowerCase()
      return getAbsenceSearchText(row.original).includes(search)
    },
  })

  return (
    <div className="rounded-lg border border-gray-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3">
        <label htmlFor="absence-search" className="sr-only">
          Search an absence
        </label>
        <input
          id="absence-search"
          type="search"
          value={globalFilter}
          onChange={(event) => setGlobalFilter(event.currentTarget.value)}
          placeholder="Search an absence..."
          className="h-10 w-full max-w-md rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none placeholder:text-gray-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
        />
        {canTreat && (
          <div className="flex items-center gap-2">
            <label htmlFor="absence-export-mode" className="sr-only">
              Export mode
            </label>
            <select
              id="absence-export-mode"
              value={exportMode}
              onChange={(event) =>
                setExportMode(event.currentTarget.value as ExportMode)
              }
              className="h-10 rounded-md border border-gray-300 bg-white px-3 text-sm text-gray-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All</option>
              <option value="accepted">Accepted absences</option>
              <option value="by-student">Per student (accepted)</option>
              <option value="by-exam">Per exam (accepted)</option>
            </select>
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="h-10 rounded-md bg-blue-600 px-4 text-sm font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isExporting ? "Exporting..." : "Export"}
            </button>
          </div>
        )}
      </div>
      <div className="max-h-[calc(100dvh-10rem)] overflow-auto rounded-b-lg">
        <table className="min-w-full border-collapse text-sm">
          <thead className="sticky top-0 z-20 bg-gray-50 shadow-[0_1px_0_var(--color-gray-200)] text-left text-xs font-semibold uppercase tracking-wide text-gray-500">
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => {
                  const isSorted = header.column.getIsSorted()

                  return (
                    <th
                      key={header.id}
                      aria-sort={
                        isSorted === "asc"
                          ? "ascending"
                          : isSorted === "desc"
                            ? "descending"
                            : "none"
                      }
                      className={`px-4 py-3 ${header.column.id === "sac_status" ? "text-center" : ""} ${header.column.id === "sciper" ? "sticky left-0 z-30 bg-gray-50 shadow-[1px_0_0_var(--color-gray-200)]" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap hover:text-gray-900"
                      >
                        {flexRender(
                          header.column.columnDef.header,
                          header.getContext(),
                        )}
                        <span
                          aria-hidden="true"
                          className="w-3 text-center text-gray-400"
                        >
                          {isSorted === "asc"
                            ? "↑"
                            : isSorted === "desc"
                              ? "↓"
                              : "↕"}
                        </span>
                      </button>
                    </th>
                  )
                })}
              </tr>
            ))}
          </thead>
          <tbody className="divide-y divide-gray-100">
            {table.getRowModel().rows.map(({ original: absence }) => (
              <tr className="group align-top hover:bg-gray-50" key={absence.id}>
                <td className="sticky left-0 z-10 bg-white px-4 py-3 text-gray-900 shadow-[1px_0_0_var(--color-gray-200)] group-hover:bg-gray-50">
                  {String(absence.sciper)}
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">
                  {absence.first_name}
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">
                  {absence.last_name}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                  {dateToString(absence.certificate_date_from)}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                  {dateToString(absence.certificate_date_to)}
                </td>
                {canTreat && (
                  <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                    <a
                      href={`/api/cereal/diff-exams/absence-certificate/${encodeURIComponent(absence.id)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-blue-600 underline-offset-2 hover:underline"
                    >
                      Open
                    </a>
                  </td>
                )}
                <td className="px-4 py-3 text-gray-700">
                  <TextareaRemarks
                    defaultValue={absence.comment}
                    id={absence.id}
                    onChange={updateAbsenceComment}
                  />
                </td>
                <td className="px-4 py-3 text-center">
                  {canTreat &&
                  (absence.sac_status === "not_treated" ||
                    absence.sac_status === "on_hold") ? (
                    <div className="flex flex-col items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setTreatingAbsence(absence)}
                        className="whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:cursor-pointer hover:bg-blue-700"
                      >
                        Treat now
                      </button>
                      {absence.sac_status === "on_hold" && (
                        <SacStatusBadge status={absence.sac_status} />
                      )}
                    </div>
                  ) : (
                    <SacStatusBadge status={absence.sac_status} />
                  )}
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-gray-700">
                  {dateToString(absence.created_at)}
                </td>
                {canManageAccommodations && (
                  <td className="px-4 py-3">
                    <AccommodationsButton absence={absence} />
                  </td>
                )}
                <td className="px-4 py-3">
                  {absence.deferred_exam_registrations.length > 0 ? (
                    <table className="w-full overflow-hidden rounded-md border border-gray-200 text-xs">
                      <thead className="bg-gray-100 text-left font-semibold text-gray-600">
                        <tr>
                          <th className="px-3 py-2">Course code</th>
                          <th className="px-3 py-2">Course name</th>
                          <th className="px-3 py-2">Exam date</th>
                          <th className="px-3 py-2 text-center">
                            SAC accepted
                          </th>
                          <th className="px-3 py-2">SAC remark</th>
                          <th className="px-3 py-2 text-center">
                            ISA has grade
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100 bg-white">
                        {absence.deferred_exam_registrations.map((exam) => (
                          <tr key={exam.id}>
                            <td className="whitespace-nowrap px-3 py-2 font-medium text-gray-900">
                              {exam.exam_code}
                            </td>
                            <td className="px-3 py-2 text-gray-700">
                              {exam.exam_name}
                            </td>
                            <td className="whitespace-nowrap px-3 py-2 text-gray-700">
                              {formatExamSchedule(exam)}
                            </td>
                            <td className="px-3 py-2 text-center">
                              <SacStatusBadge status={exam.sac_status} />
                            </td>
                            <td className="px-3 py-2 text-gray-700">
                              <TextareaRemarks
                                defaultValue={exam.sac_remark}
                                id={exam.id}
                                onChange={updateRegistrationSacRemark}
                              />
                            </td>
                            <td className="px-3 py-2 text-center">
                              <BooleanCheckbox
                                defaultValue={exam.isa_has_grade}
                                absenceId={exam.id}
                                onUpdate={updateRegistrationIsaHasGrade}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  ) : (
                    <span className="text-gray-400">No deferred exam</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {accommodationsAbsence && (
        <AccommodationsModal
          absence={accommodationsAbsence}
          onClose={() => setAccommodationsAbsence(null)}
          onSaved={async () => {
            setAccommodationsAbsence(null)
            await Promise.all([loadAbsences(), loadIdsToReview()])
          }}
        />
      )}
      {treatingAbsence && (
        <TreatAbsenceModal
          absence={treatingAbsence}
          onClose={() => setTreatingAbsence(null)}
          onTreated={async () => {
            setTreatingAbsence(null)
            await loadAbsences()
          }}
        />
      )}
    </div>
  )
}
