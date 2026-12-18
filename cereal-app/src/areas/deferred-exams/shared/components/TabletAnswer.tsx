import React from "react"

// Yes / No answer to "Do you need a tablet for this deferred exam?"
export default function TabletAnswer({
  examName,
  name,
  value,
  onChange,
}: {
  examName: string
  name: string
  value: boolean | undefined
  onChange: (answer: boolean) => void
}) {
  return (
    <div
      role="radiogroup"
      aria-label={`Tablet needed for the deferred exam of ${examName}`}
      className="flex gap-4"
    >
      {[
        { label: "Yes", answer: true },
        { label: "No", answer: false },
      ].map(({ label, answer }) => (
        <label key={label} className="flex cursor-pointer items-center gap-1">
          <input
            type="radio"
            name={name}
            className="size-4 cursor-pointer accent-primary-500"
            checked={value === answer}
            onChange={() => onChange(answer)}
          />
          {label}
        </label>
      ))}
    </div>
  )
}
