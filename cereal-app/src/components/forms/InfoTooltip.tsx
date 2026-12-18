"use client"

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react"

interface InfoTooltipProps {
  children: React.ReactNode
  label?: string
}

// Space between the button and the tooltip, and between the tooltip and the screen edges
const GAP = 8

export default function InfoTooltip({
  children,
  label = "More info",
}: InfoTooltipProps) {
  const id = useId()
  const buttonRef = useRef<HTMLButtonElement>(null)
  const tooltipRef = useRef<HTMLSpanElement>(null)
  const [open, setOpen] = useState(false)

  // The tooltip is `fixed`, placed from the button's position on screen, so it
  // isn't clipped by scrolling containers (e.g. the exam modal)
  useLayoutEffect(() => {
    const tooltip = tooltipRef.current
    const button = buttonRef.current
    if (!open || !tooltip || !button) return

    const buttonRect = button.getBoundingClientRect()
    const { width, height } = tooltip.getBoundingClientRect()
    const centeredLeft = buttonRect.left + buttonRect.width / 2 - width / 2
    const left = Math.min(
      Math.max(centeredLeft, GAP),
      window.innerWidth - width - GAP,
    )
    // Above the button, or below it when there isn't enough room
    const above = buttonRect.top - height - GAP
    const top = above >= GAP ? above : buttonRect.bottom + GAP

    tooltip.style.left = `${left}px`
    tooltip.style.top = `${top}px`
    tooltip.style.visibility = "visible"
  }, [open])

  // A fixed tooltip doesn't follow the page when it scrolls, so it closes instead
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener("scroll", close, true)
    window.addEventListener("resize", close)
    return () => {
      window.removeEventListener("scroll", close, true)
      window.removeEventListener("resize", close)
    }
  }, [open])

  return (
    <span
      className="relative inline-flex h-5 w-5"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") setOpen(false)
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        aria-label={label}
        aria-describedby={open ? id : undefined}
        className="flex h-5 w-5 items-center justify-center rounded-full border border-slate-400 text-xs font-semibold leading-none text-slate-700 hover:border-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:ring-offset-2"
      >
        ?
      </button>
      {open && (
        <span
          ref={tooltipRef}
          id={id}
          role="tooltip"
          // Hidden until placed, so it doesn't flash at the wrong spot
          style={{ visibility: "hidden" }}
          className="fixed z-50 w-max max-w-[min(24rem,calc(100vw-1rem))] select-text rounded-md border border-slate-700 bg-white p-2 text-xs font-normal text-slate-800 shadow-lg"
        >
          {children}
        </span>
      )}
    </span>
  )
}
