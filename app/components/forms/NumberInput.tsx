import { useId } from "react"

import InfoTooltip from "@/app/components/forms/InfoTooltip"
import { RedAsterisk } from "@/app/components/forms/RedAsterisk"

interface NumberFieldProps {
  label: string
  help?: React.ReactNode
  required?: boolean
  value: number | ""
  onChange: (value: number) => void
  min?: number
  disabled?: boolean
}

export default function NumberInput({
  label,
  help,
  required,
  value,
  onChange,
  min,
  disabled,
}: NumberFieldProps) {
  const id = useId()

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center gap-1">
        <label htmlFor={id}>
          {label} {required && <RedAsterisk />}
        </label>
        {help && <InfoTooltip label={`Help: ${label}`}>{help}</InfoTooltip>}
      </div>
      <input
        id={id}
        className="rounded-md border border-slate-300 bg-white p-2 focus:outline-none focus:ring-2 focus:ring-red-500 text-right disabled:bg-slate-100 disabled:text-slate-700"
        type="number"
        min={min}
        disabled={disabled}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  )
}