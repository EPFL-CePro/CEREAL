import * as React from "react"

import { formatDateOnlyValue } from "@/app/lib/dates/date-time"
import { type Exam } from "@/types/exam"
import { type ExamStatus } from "@/types/examStatus"
import { type ExamType } from "@/types/examType"
import { type Service } from "@/types/service"
import { type ServiceLevel } from "@/types/serviceLevel"

type DetailItemProps = {
  label: string
  value: React.ReactNode
  className?: string
}

function DetailItem({ label, value, className = "" }: DetailItemProps) {
  return (
    <div className={`rounded-2xl bg-slate-50 p-4 ${className}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.18em] text-slate-400">
        {label}
      </p>
      <p className="mt-1 whitespace-pre-wrap text-sm font-medium">{value}</p>
    </div>
  )
}

type ExamDetailsModalProps = {
  exam: Exam
  serviceLevels: ServiceLevel[]
  services: Service[]
  examTypes: ExamType[]
  examStatus: ExamStatus[]
  onClose: () => void
}

export default function ExamDetailsModal({
  exam,
  serviceLevels,
  services,
  examTypes,
  examStatus,
  onClose,
}: ExamDetailsModalProps) {
  const details = [
    {
      label: "Service level",
      value:
        serviceLevels.find((s) => s.id === exam.service_level_id)?.name ??
        "Unknown",
    },
    {
      label: "Service",
      value: services.find((s) => s.id === exam.service_id)?.code ?? "Unknown",
    },
    {
      label: "Exam type",
      value:
        examTypes.find((t) => t.id === exam.exam_type_id)?.code ?? "Unknown",
    },
    {
      label: "Status",
      value:
        examStatus.find((s) => s.id === exam.exam_status_id)?.code ?? "Unknown",
    },
    {
      label: "Exam date",
      value: formatDateOnlyValue(exam.exam_date) || "Not set",
    },
    { label: "Semester", value: exam.exam_semester ?? "Not set" },
    { label: "Students", value: exam.nb_students ?? "Not set" },
    { label: "Pages", value: exam.nb_pages ?? "Not set" },
  ]

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/25 backdrop-blur-sm">
      <dialog
        open
        className="modal top-1/8 left-1/8 w-3/4 rounded-xl opacity-98 drop-shadow-2xl md:left-1/4 md:w-2/4"
        onClose={onClose}
      >
        <div className="rounded-xl bg-white p-8 text-slate-900">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-400">
                Exam details
              </p>
              <h2 className="mt-2 text-2xl font-semibold">{exam.name}</h2>
              <p className="mt-1 font-mono text-sm text-slate-500">
                {exam.code}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-full border border-red-400 px-3 py-1 text-sm text-gray-600 transition ease-in-out hover:cursor-pointer hover:bg-red-600 hover:text-white"
            >
              Close
            </button>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {details.map((detail) => (
              <DetailItem key={detail.label} {...detail} />
            ))}
          </div>

          <DetailItem
            label="Remark"
            value={exam.remark || "No remark"}
            className="mt-4"
          />
        </div>
      </dialog>
    </div>
  )
}
