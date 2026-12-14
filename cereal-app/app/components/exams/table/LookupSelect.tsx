const COMPACT_SELECT_CLASS =
  "h-9 max-w-[9rem] rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-sm text-slate-600"

// An item of a list the exams refer to by id (service, exam type, ...), with the label shown for it
export type LookupOption = { id: number; label: string }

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
  return (
    <select
      defaultValue={value ?? ""}
      className={className}
      onChange={(e) => onSave(e.target.value)}
    >
      {emptyLabel !== undefined && <option value="">{emptyLabel}</option>}
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  )
}
