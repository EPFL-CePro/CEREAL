import {
  type DeferredExamSlot,
  type DeferredSessionDaySlot,
  type ExtraTimePlacement,
} from "@/areas/deferred-exams/shared/types/deferred-session"

/* Hours of the morning and of the afternoon of a day, as edited in the form of
the session. A slot that is not chosen keeps its values, so that unchecking it
by mistake loses nothing. */
export type SlotForm = {
  enabled: boolean
  start_time: string // "HH:MM", "" while not typed
  end_time: string
  extra_time_placement: ExtraTimePlacement | "" // "" while not chosen
}

export type DaySlotsForm = Record<DeferredExamSlot, SlotForm>

export const SLOT_NAMES: DeferredExamSlot[] = ["morning", "afternoon"]

export const SLOT_LABELS: Record<DeferredExamSlot, string> = {
  morning: "Morning",
  afternoon: "Afternoon",
}

export const EXTRA_TIME_PLACEMENT_LABELS: Record<ExtraTimePlacement, string> = {
  before: "Extra time before the exam",
  after: "Extra time after the exam",
}

const EMPTY_SLOT: SlotForm = {
  enabled: false,
  start_time: "",
  end_time: "",
  extra_time_placement: "",
}

// Form of a day from its saved slots (none for the sessions created before the hours)
export function toDaySlotsForm(slots: DeferredSessionDaySlot[]): DaySlotsForm {
  const form = { morning: { ...EMPTY_SLOT }, afternoon: { ...EMPTY_SLOT } }
  for (const slot of slots) {
    form[slot.slot] = {
      enabled: true,
      start_time: slot.start_time,
      end_time: slot.end_time,
      extra_time_placement: slot.extra_time_placement,
    }
  }
  return form
}

// The rule must be chosen before the slots can be checked by getDayScheduleError
export function getSlotsFormError(form: DaySlotsForm): string | null {
  const missing = SLOT_NAMES.find(
    (name) => form[name].enabled && form[name].extra_time_placement === "",
  )
  return missing ? `Choose the extra time rule of the ${missing}.` : null
}

// Slots saved for the day: the checked ones only. Call getSlotsFormError first.
export function toDaySlots(form: DaySlotsForm): DeferredSessionDaySlot[] {
  return SLOT_NAMES.filter((name) => form[name].enabled).map((name) => ({
    slot: name,
    start_time: form[name].start_time,
    end_time: form[name].end_time,
    extra_time_placement: form[name].extra_time_placement as ExtraTimePlacement,
  }))
}

// Slot given to a new exam of the day: the first chosen one
export function getDefaultExamSlot(form: DaySlotsForm): DeferredExamSlot {
  return SLOT_NAMES.find((name) => form[name].enabled) ?? "morning"
}
