import { type UseFormRegisterReturn } from "react-hook-form"

import FieldBase, {
  type FieldProps,
  inputClasses,
} from "@/app/components/forms/primitives/FieldBase"

interface TextInputProps extends FieldProps {
  registration: UseFormRegisterReturn
  type?: "text" | "email" | "tel" | "url" | "search"
  placeholder?: string
  maxLength?: number
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"]
  autoComplete?: string
}

export default function TextInput({
  registration,
  type = "text",
  placeholder,
  maxLength,
  inputMode,
  autoComplete,
  disabled,
  ...fieldProps
}: TextInputProps) {
  return (
    <FieldBase {...fieldProps} disabled={disabled || registration.disabled}>
      {({ id, status, disabled: isDisabled, aria }) => (
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          maxLength={maxLength}
          inputMode={inputMode}
          autoComplete={autoComplete}
          {...registration}
          disabled={isDisabled}
          {...aria}
          className={inputClasses(status)}
        />
      )}
    </FieldBase>
  )
}
