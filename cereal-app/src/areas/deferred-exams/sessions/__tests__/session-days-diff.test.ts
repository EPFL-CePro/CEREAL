import { describe, expect, it } from "vitest"

import { diffSessionDays } from "@/areas/deferred-exams/sessions/utils/session-days-diff"
import {
  type DeferredExamSlot,
  type DeferredSessionDay,
  type DeferredSessionDaySlot,
  type NewDeferredSessionExam,
} from "@/areas/deferred-exams/shared/types/deferred-session"

const ADA = { firstname: "Ada", name: "Lovelace", sciper: "111111" }
const ALAN = { firstname: "Alan", name: "Turing", sciper: "222222" }

const morning: DeferredSessionDaySlot = {
  slot: "morning",
  start_time: "08:00",
  end_time: "12:00",
  extra_time_placement: "before",
}

const newExam = (
  code: string,
  slot: DeferredExamSlot = "morning",
  teachers = [ADA],
): NewDeferredSessionExam => ({
  exam_code: code,
  exam_name: `Name of ${code}`,
  teachers,
  slot,
})

const newDay = (date: string, exams: NewDeferredSessionExam[]) => ({
  date: new Date(date),
  slots: [morning],
  exams,
})

function savedDay(
  id: number,
  date: string,
  exams: Record<number, NewDeferredSessionExam>,
): DeferredSessionDay {
  return {
    id,
    session_id: 1,
    ...newDay(date, []),
    exams: Object.entries(exams).map(([examId, exam]) => ({
      id: Number(examId),
      day_id: id,
      session_id: 1,
      ...exam,
    })),
  }
}

const NO_CHANGE = { removedIds: [], updated: [], added: [] }

describe("diffSessionDays", () => {
  it("keeps every day and exam when nothing has changed", () => {
    const diff = diffSessionDays(
      [savedDay(1, "2026-07-06", { 10: newExam("A"), 11: newExam("B") })],
      [newDay("2026-07-06", [newExam("A"), newExam("B")])],
    )

    expect(diff).toEqual({
      removedIds: [],
      kept: [{ id: 1, slots: [morning], exams: NO_CHANGE }],
      added: [],
    })
  })

  it("ignores the order of the keys of the teachers", () => {
    const teacher = { sciper: "111111", name: "Lovelace", firstname: "Ada" }
    const diff = diffSessionDays(
      [savedDay(1, "2026-07-06", { 10: newExam("A", "morning", [teacher]) })],
      [newDay("2026-07-06", [newExam("A")])],
    )

    expect(diff.kept[0].exams).toEqual(NO_CHANGE)
  })

  it("adds and removes exams without touching the others", () => {
    const diff = diffSessionDays(
      [savedDay(1, "2026-07-06", { 10: newExam("A"), 11: newExam("B") })],
      [newDay("2026-07-06", [newExam("B"), newExam("C")])],
    )

    expect(diff.kept[0].exams).toEqual({
      removedIds: [10],
      updated: [],
      added: [newExam("C")],
    })
  })

  it("updates an exam in place when its teachers have changed", () => {
    const edited = newExam("A", "morning", [ADA, ALAN])
    const diff = diffSessionDays(
      [savedDay(1, "2026-07-06", { 10: newExam("A") })],
      [newDay("2026-07-06", [edited])],
    )

    expect(diff.kept[0].exams).toEqual({
      ...NO_CHANGE,
      updated: [{ id: 10, exam: edited }],
    })
  })

  it("replaces an exam moved to another slot", () => {
    const moved = newExam("A", "afternoon")
    const diff = diffSessionDays(
      [savedDay(1, "2026-07-06", { 10: newExam("A") })],
      [newDay("2026-07-06", [moved])],
    )

    expect(diff.kept[0].exams).toEqual({
      removedIds: [10],
      updated: [],
      added: [moved],
    })
  })

  it("replaces an exam moved to another day", () => {
    const diff = diffSessionDays(
      [
        savedDay(1, "2026-07-06", { 10: newExam("A") }),
        savedDay(2, "2026-07-07", {}),
      ],
      [newDay("2026-07-06", []), newDay("2026-07-07", [newExam("A")])],
    )

    expect(diff.kept.map((day) => day.exams)).toEqual([
      { ...NO_CHANGE, removedIds: [10] },
      { ...NO_CHANGE, added: [newExam("A")] },
    ])
  })

  it("replaces a day whose date has changed", () => {
    const edited = newDay("2026-07-08", [newExam("A")])
    const diff = diffSessionDays(
      [savedDay(1, "2026-07-06", { 10: newExam("A") })],
      [edited],
    )

    expect(diff).toEqual({ removedIds: [1], kept: [], added: [edited] })
  })

  it("matches each exam once when the same exam is planned twice", () => {
    const saved = [
      savedDay(1, "2026-07-06", { 10: newExam("A"), 11: newExam("A") }),
    ]

    const unchanged = [newDay("2026-07-06", [newExam("A"), newExam("A")])]
    expect(diffSessionDays(saved, unchanged).kept[0].exams).toEqual(NO_CHANGE)

    const oneLeft = [newDay("2026-07-06", [newExam("A")])]
    expect(diffSessionDays(saved, oneLeft).kept[0].exams).toEqual({
      ...NO_CHANGE,
      removedIds: [11],
    })
  })
})
