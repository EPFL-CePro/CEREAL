"use client"

interface InfoTooltipProps {
  children: React.ReactNode
  label?: string
}

export default function InfoTooltip({
  children,
  label = "More info",
}: InfoTooltipProps) {
  return (
    <span className="group relative inline-flex h-5 w-5">
      <button
        type="button"
        aria-label={label}
        className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-400 text-xs font-semibold leading-none text-slate-700 hover:border-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
      >
        ?
      </button>
      <span
        role="tooltip"
        className="invisible fixed inset-x-4 top-24 z-20 select-text rounded-md border border-slate-700 bg-white p-2 text-xs font-normal text-slate-800 opacity-0 shadow-lg transition group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100 sm:absolute sm:inset-x-auto sm:top-auto sm:bottom-5 sm:left-1/2 sm:w-max sm:max-w-96 sm:-translate-x-1/2"
      >
        {children}
      </span>
    </span>
  )
}
