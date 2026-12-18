"use client"

import { useEffect, useState } from "react"

import {
  ChevronRightIcon,
  ClockIcon,
  ExclamationTriangleIcon,
  TrashIcon,
} from "@heroicons/react/24/outline"

import ClearDeferredExamsDataButton from "@/areas/deferred-exams/sessions/components/ClearDeferredExamsDataButton"
import CreateDeferredSessionModal from "@/areas/deferred-exams/sessions/components/CreateDeferredSessionModal"
import { SLOT_LABELS } from "@/areas/deferred-exams/sessions/utils/session-schedule-form"
import {
  deleteDeferredSession,
  getAllDeferredSessions,
  insertDeferredSession,
  updateDeferredSession,
} from "@/areas/deferred-exams/shared/database"
import {
  type DeferredSession,
  type NewDeferredSession,
} from "@/areas/deferred-exams/shared/types/deferred-session"

const summaryClass =
  "flex cursor-pointer list-none items-center gap-2 [&::-webkit-details-marker]:hidden"

const sessionChevron = (
  <ChevronRightIcon className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open/session:rotate-90" />
)
const dayChevron = (
  <ChevronRightIcon className="h-4 w-4 shrink-0 text-slate-400 transition-transform group-open/day:rotate-90" />
)

// Dates are stored as DATE (UTC midnight): format them in UTC to keep the right day
const formatDay = (date: Date) =>
  new Date(date).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  })

const plural = (count: number, word: string) =>
  `${count} ${word}${count > 1 ? "s" : ""}`

// Only one session can be active at a time: mirror what the database does
const syncActive = (sessions: DeferredSession[], saved: DeferredSession) =>
  saved.is_active
    ? sessions.map((s) => (s.is_active ? { ...s, is_active: false } : s))
    : sessions

export default function DeferredSessionManager() {
  const [deferredSessions, setDeferredSessions] = useState<DeferredSession[]>(
    [],
  )
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false)
  const [editingSession, setEditingSession] = useState<DeferredSession | null>(
    null,
  )

  useEffect(() => {
    ;(async () => {
      const allDeferredSessions = await getAllDeferredSessions()
      setDeferredSessions(allDeferredSessions)
    })()
  }, [])

  const handleCreateSession = async (deferredSession: NewDeferredSession) => {
    const created = await insertDeferredSession(deferredSession)
    setDeferredSessions((prev) => [...syncActive(prev, created), created])
    setIsCreateModalOpen(false)
  }

  const handleEditSession = async (deferredSession: NewDeferredSession) => {
    if (!editingSession) return
    const updated = await updateDeferredSession(
      editingSession.id,
      deferredSession,
    )
    setDeferredSessions((prev) =>
      syncActive(prev, updated).map((s) => (s.id === updated.id ? updated : s)),
    )
    setEditingSession(null)
  }

  async function handleDeleteSession(deferredSession: DeferredSession) {
    if (
      confirm(
        "Are you sure you want to delete this session ? It will delete all days and all exams related to it.",
      )
    ) {
      await deleteDeferredSession(deferredSession)
      setDeferredSessions((prev) =>
        prev.filter((s) => s.id !== deferredSession.id),
      )
    }
  }

  return (
    <div>
      <div className="mb-4 grid gap-2">
        {deferredSessions.length === 0 && (
          <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">
            No deferred session yet.
          </p>
        )}

        {deferredSessions.map((session) => {
          const examCount = session.days.reduce(
            (n, day) => n + day.exams.length,
            0,
          )
          return (
            <details
              className="group/session rounded-lg border border-slate-200 bg-white"
              key={session.id}
            >
              <summary className={`${summaryClass} px-4 py-3`}>
                {sessionChevron}
                <span className="font-semibold text-slate-950">
                  {session.name}
                </span>
                {session.is_active && (
                  <span className="rounded-full bg-green-100 px-2 py-0.5 text-xs font-medium text-green-700">
                    Active
                  </span>
                )}
                <span className="ml-auto text-sm text-slate-500">
                  {plural(session.days.length, "day")} ·{" "}
                  {plural(examCount, "exam")}
                </span>
                <button
                  className="rounded-md border border-slate-300 px-3 py-1 text-sm font-medium text-slate-700 hover:cursor-pointer hover:bg-slate-50"
                  onClick={(e) => {
                    // Don't toggle the <details> when clicking the button
                    e.preventDefault()
                    setEditingSession(session)
                  }}
                  type="button"
                >
                  Edit
                </button>
                <button
                  className="rounded-md border border-danger-300 px-3 py-1 text-sm font-medium text-slate-700 hover:cursor-pointer hover:bg-danger-50"
                  onClick={(e) => {
                    // Don't toggle the <details> when clicking the button
                    e.preventDefault()
                    handleDeleteSession(session)
                  }}
                  type="button"
                >
                  <TrashIcon className="h-4 text-danger-600" />
                </button>
              </summary>

              <div className="grid gap-2 border-t border-slate-200 p-4">
                {session.days.length === 0 && (
                  <p className="text-sm text-slate-500">
                    No day in this session.
                  </p>
                )}

                {session.days.map((day) => (
                  <details
                    className="group/day rounded-md border border-slate-200 bg-slate-50"
                    key={day.id}
                  >
                    <summary className={`${summaryClass} px-3 py-2`}>
                      {dayChevron}
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-800">
                          {formatDay(day.date)}
                        </p>
                        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-xs">
                          {day.slots.length === 0 ? (
                            <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                              <ExclamationTriangleIcon
                                aria-hidden="true"
                                className="h-3.5 w-3.5"
                              />
                              Hours not set
                            </span>
                          ) : (
                            day.slots.map((slot) => (
                              <span
                                className="inline-flex items-center gap-1.5 whitespace-nowrap text-slate-600"
                                key={slot.slot}
                              >
                                <ClockIcon
                                  aria-hidden="true"
                                  className="h-3.5 w-3.5 text-slate-400"
                                />
                                <span className="font-medium text-slate-700">
                                  {SLOT_LABELS[slot.slot]}
                                </span>
                                <span className="tabular-nums">
                                  {slot.start_time}–{slot.end_time}
                                </span>
                                <span className="rounded bg-slate-200/70 px-1.5 py-px text-slate-600">
                                  extra time {slot.extra_time_placement}
                                </span>
                              </span>
                            ))
                          )}
                        </div>
                      </div>
                      <span className="shrink-0 whitespace-nowrap text-sm text-slate-500">
                        {plural(day.exams.length, "exam")}
                      </span>
                    </summary>

                    <ul className="grid gap-2 border-t border-slate-200 p-3">
                      {day.exams.length === 0 && (
                        <li className="text-sm text-slate-500">
                          No exam on this day.
                        </li>
                      )}

                      {day.exams.map((exam) => (
                        <li
                          className="flex items-start gap-3 rounded-md bg-white px-3 py-2 text-sm"
                          key={exam.id}
                        >
                          <span className="w-20 shrink-0 rounded bg-slate-100 px-2 py-0.5 text-center text-xs font-medium capitalize text-slate-600">
                            {exam.slot}
                          </span>
                          <div className="min-w-0">
                            <p className="font-medium text-slate-950">
                              {exam.exam_code} · {exam.exam_name}
                            </p>
                            {exam.teachers.length > 0 && (
                              <p className="text-slate-500">
                                {exam.teachers
                                  .map((t) => `${t.firstname} ${t.name}`)
                                  .join(", ")}
                              </p>
                            )}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </details>
                ))}
              </div>
            </details>
          )
        })}
      </div>
      <div className="flex flex-col items-start gap-2">
        <button
          className="btn btn-primary"
          onClick={() => setIsCreateModalOpen(true)}
        >
          Create a new session
        </button>
        <ClearDeferredExamsDataButton />
      </div>

      {isCreateModalOpen && (
        <CreateDeferredSessionModal
          onClose={() => setIsCreateModalOpen(false)}
          onSubmit={handleCreateSession}
        />
      )}

      {editingSession && (
        <CreateDeferredSessionModal
          onClose={() => setEditingSession(null)}
          onSubmit={handleEditSession}
          session={editingSession}
        />
      )}
    </div>
  )
}
