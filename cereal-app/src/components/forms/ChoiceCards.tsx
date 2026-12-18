import { useId } from "react"

import FieldBase, {
  type FieldProps,
  type FieldStatus,
  statusClasses,
} from "@/components/forms/primitives/FieldBase"

interface ChoiceOption {
  value: string
  label: string
  description?: string
  icon?: React.ReactNode
}

interface ChoiceCardsProps extends FieldProps {
  value: string
  options: ChoiceOption[]
  onChange: (value: string) => void
  stacked?: boolean // one option per line
}

function cardClasses(selected: boolean, status: FieldStatus): string {
  if (selected)
    return "border-primary-500 bg-primary-50 ring-1 ring-primary-500"
  if (status !== "default") return statusClasses[status]
  return "border-slate-300 bg-white"
}

export default function ChoiceCards({
  value,
  options,
  onChange,
  stacked,
  ...fieldProps
}: ChoiceCardsProps) {
  const name = useId()

  return (
    <FieldBase as="fieldset" {...fieldProps}>
      {({ status, disabled, aria }) => (
        <div
          className={`mt-1 grid grid-cols-1 gap-3 ${stacked ? "" : "sm:grid-cols-2"}`}
        >
          {options.map((option) => {
            const selected = option.value === value
            return (
              <label
                key={option.value}
                className={`flex items-center gap-3 rounded-md border p-3 transition has-focus-visible:ring-2 has-focus-visible:ring-primary-500 ${cardClasses(selected, status)} ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer hover:bg-slate-50"}`}
              >
                <input
                  type="radio"
                  className="sr-only"
                  name={name}
                  value={option.value}
                  checked={selected}
                  disabled={disabled}
                  aria-describedby={aria["aria-describedby"]}
                  onChange={() => onChange(option.value)}
                />
                <span
                  aria-hidden="true"
                  className={`flex size-5 shrink-0 items-center justify-center rounded-full border-2 bg-white ${selected ? "border-primary-500" : "border-slate-400"}`}
                >
                  {selected && (
                    <span className="size-2.5 rounded-full bg-primary-500" />
                  )}
                </span>
                {option.icon && (
                  <span className="mt-0.5 shrink-0 text-primary-500">
                    {option.icon}
                  </span>
                )}
                <span className="flex flex-col">
                  <span>{option.label}</span>
                  {option.description && (
                    <span className="text-xs text-slate-600">
                      {option.description}
                    </span>
                  )}
                </span>
              </label>
            )
          })}
        </div>
      )}
    </FieldBase>
  )
}
