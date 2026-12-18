import FieldBase, {
  type FieldProps,
  type FieldStatus,
  statusClasses,
} from "@/components/forms/primitives/FieldBase"

interface CheckboxProps extends FieldProps {
  description?: string
  checked: boolean
  onChange: (checked: boolean) => void
}

function cardClasses(checked: boolean, status: FieldStatus): string {
  if (status !== "default") return statusClasses[status]
  if (checked) return "border-primary-500 bg-primary-50"
  return "border-slate-300 bg-white hover:bg-slate-50"
}

export default function Checkbox({
  description,
  checked,
  onChange,
  ...fieldProps
}: CheckboxProps) {
  return (
    <FieldBase labelPlacement="control" {...fieldProps}>
      {({ id, status, disabled, aria, label, help }) => (
        <div
          className={`relative flex items-start gap-3 rounded-md border px-3 py-2 transition has-focus-visible:ring-2 has-focus-visible:ring-primary-500 ${cardClasses(checked, status)} ${disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}`}
        >
          <input
            id={id}
            type="checkbox"
            className="mt-0.5 size-5 shrink-0 cursor-[inherit] accent-primary-500"
            checked={checked}
            disabled={disabled}
            {...aria}
            onChange={(e) => onChange(e.target.checked)}
          />
          <span className="flex flex-col">
            <span className="flex items-center gap-1">
              {/* The ::after covers the whole card, so clicking anywhere on it toggles the checkbox */}
              <label htmlFor={id} className="after:absolute after:inset-0">
                {label}
              </label>
              {/* Above the ::after, so the tooltip stays hoverable and doesn't toggle the checkbox */}
              {help && <span className="relative z-10">{help}</span>}
            </span>
            {description && (
              <span className="text-sm text-slate-600">{description}</span>
            )}
          </span>
        </div>
      )}
    </FieldBase>
  )
}
