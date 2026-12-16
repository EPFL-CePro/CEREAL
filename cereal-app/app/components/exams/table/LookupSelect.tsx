import * as React from "react"

const COMPACT_SELECT_CLASS =
  "h-9 max-w-[9rem] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-600"
// Pill colored like the selected option (exam status)
const PILL_SELECT_CLASS =
  "h-8 max-w-[10rem] cursor-pointer rounded-full border px-3 text-xs font-semibold transition"

// An item of a list the exams refer to by id (service, exam type, ...), with the label shown for it
export type LookupOption = { id: number; label: string; color?: string }

// Darker text and light background of the color, so the text stays readable
const textColor = (color: string) => `color-mix(in srgb, ${color} 75%, black)`
const pillStyle = (color: string): React.CSSProperties => ({
  color: textColor(color),
  backgroundColor: `color-mix(in srgb, ${color} 15%, white)`,
  borderColor: `color-mix(in srgb, ${color} 45%, white)`,
})

type LookupSelectProps = {
  value: number | null | undefined
  options: LookupOption[]
  onSave: (value: string) => Promise<void>
  // Adds a first option with the value "" (no value)
  emptyLabel?: string
  className?: string
}

export function LookupSelect({
  value,
  options,
  onSave,
  emptyLabel,
  className = COMPACT_SELECT_CLASS,
}: LookupSelectProps) {
  // Kept here so the color follows the choice right away, before the save
  const [selected, setSelected] = React.useState(String(value ?? ""))
  const color = options.find((option) => String(option.id) === selected)?.color

  return (
    <select
      value={selected}
      className={color ? PILL_SELECT_CLASS : className}
      style={color ? pillStyle(color) : undefined}
      onChange={(e) => {
        setSelected(e.target.value)
        onSave(e.target.value)
      }}
    >
      {emptyLabel !== undefined && (
        <option value="" className="bg-white text-slate-600">
          {emptyLabel}
        </option>
      )}
      {options.map((option) => (
        // White list with the color of each option as text, instead of the pill's colors for all
        <option
          key={option.id}
          value={option.id}
          style={{
            backgroundColor: "white",
            color: option.color ? textColor(option.color) : "#475569",
          }}
        >
          {option.label}
        </option>
      ))}
    </select>
  )
}
