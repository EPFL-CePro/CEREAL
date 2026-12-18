import { useId } from "react"

import {
  ExclamationCircleIcon,
  ExclamationTriangleIcon,
} from "@heroicons/react/24/outline"

import InfoTooltip from "@/components/forms/InfoTooltip"
import { RedAsterisk } from "@/components/forms/RedAsterisk"

export type FieldStatus = "default" | "warning" | "error"

// Shared props of every form input, passed on to FieldBase
export interface FieldProps {
  label: string
  help?: React.ReactNode // "?" tooltip next to the label
  hint?: React.ReactNode // always-visible gray text under the control
  warning?: React.ReactNode // non-blocking, orange
  error?: React.ReactNode // blocking, red; wins over warning
  required?: boolean
  disabled?: boolean
}

// What FieldBase gives the control it wraps
export interface FieldControl {
  id: string
  status: FieldStatus
  disabled: boolean
  // ARIA attributes to spread on the control
  aria: {
    "aria-describedby"?: string
    "aria-invalid"?: true
    "aria-required"?: true
  }
  // For controls that render their own label (labelPlacement="control")
  label: React.ReactNode
  help: React.ReactNode
}

interface FieldBaseProps extends Omit<FieldProps, "label"> {
  // Optional only for controls that have their own visible text (FileDropzone, Select)
  label?: string
  // fieldset: for a group of controls (radios)
  as?: "div" | "fieldset"
  // control: the control renders `label` and `help` itself (Checkbox)
  labelPlacement?: "top" | "control"
  children: (control: FieldControl) => React.ReactNode
}

// Border/focus classes for each status, shared by every control: only the border
// changes color, the background stays white
export const statusClasses: Record<FieldStatus, string> = {
  default: "border-slate-300 bg-white focus:ring-primary-500",
  warning: "border-orange-500 bg-white focus:ring-orange-500",
  error: "border-danger-500 bg-white focus:ring-danger-500",
}

// Full classes for text-like inputs (number, date, text...)
export function inputClasses(status: FieldStatus): string {
  return `rounded-md border p-2 focus:outline-none focus:ring-2 disabled:bg-slate-100 disabled:text-slate-700 ${statusClasses[status]}`
}

// The message is one line of colored text under the control, no box
const messageStyles = {
  warning: { className: "text-orange-700", icon: ExclamationTriangleIcon },
  error: { className: "text-danger-600", icon: ExclamationCircleIcon },
}

function getStatus(
  error?: React.ReactNode,
  warning?: React.ReactNode,
): FieldStatus {
  if (error) return "error"
  if (warning) return "warning"
  return "default"
}

/**
 * @internal Base wrapper for form inputs: label, help tooltip, hint,
 * warning, error, required and disabled. Don't use it directly in forms;
 * use NumberInput, ChoiceCards, etc.
 */
export default function FieldBase({
  label,
  help,
  hint,
  warning,
  error,
  required = false,
  disabled = false,
  as = "div",
  labelPlacement = "top",
  children,
}: FieldBaseProps) {
  const id = useId()
  const labelId = `${id}-label`
  const status = getStatus(error, warning)
  const message = error || warning
  const hintId = hint ? `${id}-hint` : undefined
  const messageId = message ? `${id}-message` : undefined
  const describedBy = [hintId, messageId].filter(Boolean).join(" ") || undefined

  const labelContent = label ? (
    <>
      {label} {required && <RedAsterisk />}
    </>
  ) : null

  const helpTooltip = help ? (
    <InfoTooltip label={label ? `Help: ${label}` : undefined}>
      {help}
    </InfoTooltip>
  ) : null

  // A fieldset is named with aria-labelledby rather than a <legend>, because a
  // legend must be the fieldset's first child and can't sit next to the tooltip
  const showHeader = labelPlacement === "top" && (labelContent || helpTooltip)

  const header = showHeader ? (
    <div className="flex items-center gap-1">
      {labelContent && as === "fieldset" && (
        <span id={labelId}>{labelContent}</span>
      )}
      {labelContent && as === "div" && (
        <label htmlFor={id}>{labelContent}</label>
      )}
      {helpTooltip}
    </div>
  ) : null

  const Wrapper = as
  const messageStyle = status === "default" ? null : messageStyles[status]
  const MessageIcon = messageStyle?.icon

  return (
    <Wrapper
      className="flex min-w-0 flex-col gap-1"
      aria-labelledby={as === "fieldset" && labelContent ? labelId : undefined}
      // Lets focusFirstError find invalid groups (radios can't carry aria-invalid)
      data-invalid={status === "error" || undefined}
    >
      {header}

      {children({
        id,
        status,
        disabled,
        aria: {
          "aria-describedby": describedBy,
          "aria-invalid": status === "error" || undefined,
          "aria-required": required || undefined,
        },
        label: labelContent,
        help: helpTooltip,
      })}

      {message && messageStyle && MessageIcon && (
        <p
          id={messageId}
          role="alert"
          className={`flex items-start gap-1.5 text-xs ${messageStyle.className}`}
        >
          <MessageIcon className="size-4 shrink-0" aria-hidden="true" />
          <span>{message}</span>
        </p>
      )}
      {hint && (
        <p id={hintId} className="text-xs text-slate-600">
          {hint}
        </p>
      )}
    </Wrapper>
  )
}
