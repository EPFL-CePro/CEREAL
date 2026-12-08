import FieldBase, {
  type FieldProps,
  inputClasses,
} from "@/app/components/forms/primitives/FieldBase"

interface NumberInputProps extends FieldProps {
  value: number | ""
  onChange: (value: number) => void
  min?: number
}

export default function NumberInput({
  value,
  onChange,
  min,
  ...fieldProps
}: NumberInputProps) {
  return (
    <FieldBase {...fieldProps}>
      {({ id, status, disabled, aria }) => (
        <input
          id={id}
          type="number"
          min={min}
          disabled={disabled}
          value={value}
          {...aria}
          onChange={(e) => onChange(Number(e.target.value))}
          className={`text-right ${inputClasses(status)}`}
        />
      )}
    </FieldBase>
  )
}
