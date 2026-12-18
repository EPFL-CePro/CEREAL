import { type UseFormRegisterReturn } from "react-hook-form"

import FieldBase, {
  type FieldProps,
  inputClasses,
} from "@/components/forms/primitives/FieldBase"

interface DateInputProps extends FieldProps {
  registration: UseFormRegisterReturn
}

export default function DateInput({
  registration,
  disabled,
  ...fieldProps
}: DateInputProps) {
  return (
    <FieldBase {...fieldProps} disabled={disabled || registration.disabled}>
      {({ id, status, disabled: isDisabled, aria }) => (
        <input
          id={id}
          type="date"
          {...registration}
          disabled={isDisabled}
          {...aria}
          className={`text-right accent-primary-500 ${inputClasses(status)}`}
        />
      )}
    </FieldBase>
  )
}
