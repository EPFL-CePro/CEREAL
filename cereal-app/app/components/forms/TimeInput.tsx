import { normalizeTimeOfDay } from "@/app/lib/dates/time-of-day"

type Props = {
  "aria-label": string
  className?: string
  value: string // "HH:MM"
  onChange: (value: string) => void
}

/* Time of day always written in 24 h ("HH:MM"). A native <input type="time">
shows AM/PM depending on the language of the browser, so a text field is used
and the time is put in shape when the field is left. */
export default function TimeInput({
  "aria-label": ariaLabel,
  className,
  value,
  onChange,
}: Props) {
  return (
    <input
      aria-label={ariaLabel}
      className={`${className ?? ""} w-20 text-center tabular-nums`}
      inputMode="numeric"
      maxLength={5}
      onBlur={(e) => onChange(normalizeTimeOfDay(e.target.value))}
      onChange={(e) => onChange(e.target.value.replace(/[^\d:]/g, ""))}
      placeholder="HH:MM"
      type="text"
      value={value}
    />
  )
}
