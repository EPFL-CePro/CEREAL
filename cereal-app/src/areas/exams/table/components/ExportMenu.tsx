import {
  ChevronDownIcon,
  DocumentArrowDownIcon,
  DocumentTextIcon,
  TableCellsIcon,
} from "@heroicons/react/24/outline"

export type ExportFormat = "csv" | "xlsx"

const EXPORT_OPTIONS = [
  { format: "xlsx", label: "Excel (.xlsx)", icon: TableCellsIcon },
  { format: "csv", label: "CSV (.csv)", icon: DocumentTextIcon },
] as const

type ExportMenuProps = {
  // Shown at the top of the menu, e.g. what will be exported
  description: string
  onExport: (format: ExportFormat) => void
}

// "Export" button with a menu to choose the format
export default function ExportMenu({ description, onExport }: ExportMenuProps) {
  return (
    <details className="group relative">
      <summary className="btn btn-primary h-10 cursor-pointer list-none text-nowrap [&::-webkit-details-marker]:hidden">
        <DocumentArrowDownIcon className="size-5 shrink-0" aria-hidden="true" />
        Export
        <ChevronDownIcon
          className="size-4 shrink-0 transition-transform group-open:rotate-180"
          aria-hidden="true"
        />
      </summary>
      <div className="absolute right-0 z-9999 mt-2 w-60 rounded-xl border border-slate-200 bg-white p-2 shadow-lg">
        <p className="px-2 pt-1 pb-2 text-xs text-slate-500">{description}</p>
        {EXPORT_OPTIONS.map((option) => (
          <button
            key={option.format}
            type="button"
            className="flex w-full items-center gap-2 rounded-lg px-2 py-2 text-left text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            onClick={(event) => {
              // Closes the menu
              event.currentTarget.closest("details")?.removeAttribute("open")
              onExport(option.format)
            }}
          >
            <option.icon
              className="size-5 shrink-0 text-slate-500"
              aria-hidden="true"
            />
            {option.label}
          </button>
        ))}
      </div>
    </details>
  )
}
