"use client"

// Visual preview of what will be printed: N complete sets of P pages each
import { useEffect, useRef, useState } from "react"

const DEFAULT_VISIBLE_SETS = 6 // used until the container has been measured
const MIN_VISIBLE_SETS = 3 // first set, "+N sets" card, last set
const MAX_VISIBLE_SHEETS = 5 // sheets drawn in each stack
const SHEET_WIDTH = 48
const SHEET_HEIGHT = 64
const SHEET_OFFSET = 3
const GAP = 16 // matches gap-4

const formatNumber = (n: number) => n.toLocaleString("en-US")
const plural = (n: number, word: string) =>
  `${formatNumber(n)} ${n === 1 ? word : `${word}s`}`

interface PrintPreviewProps {
  copies: number
  pages: number
}

export default function PrintPreview({ copies, pages }: PrintPreviewProps) {
  const rowRef = useRef<HTMLDivElement>(null)
  const [maxVisibleSets, setMaxVisibleSets] = useState(DEFAULT_VISIBLE_SETS)
  const sheets = Math.min(Math.max(pages, 1), MAX_VISIBLE_SHEETS)
  const itemWidth = SHEET_WIDTH + (sheets - 1) * SHEET_OFFSET

  // Show as many stacks as fit in one row of the container
  useEffect(() => {
    const row = rowRef.current
    if (!row) return
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width
      const fit = Math.floor((width + GAP) / (itemWidth + GAP))
      setMaxVisibleSets(Math.max(MIN_VISIBLE_SETS, fit))
    })
    observer.observe(row)
    return () => observer.disconnect()
  }, [itemWidth])

  const isValid =
    Number.isInteger(copies) &&
    copies > 0 &&
    Number.isInteger(pages) &&
    pages > 0

  const total = copies * pages
  const hasOverflow = isValid && copies > maxVisibleSets
  // With overflow: first sets, a "+N sets" card, then the last set
  const leadingSets = hasOverflow ? maxVisibleSets - 2 : copies
  const hiddenSets = copies - leadingSets - 1
  const summary = isValid
    ? `${plural(copies, "set")} × ${plural(pages, "page")} = ${plural(total, "page")} in total`
    : undefined

  return (
    <figure className="w-full rounded-lg border border-gray-200 bg-white p-4">
      <div
        ref={rowRef}
        role={isValid ? "img" : undefined}
        aria-label={summary}
        className={`flex w-full items-start gap-4 ${hasOverflow ? "justify-between" : ""}`}
      >
        {!isValid && (
          <p className="w-full py-6 text-center text-gray-500">
            Enter the number of copies and pages per document to see what will
            be printed.
          </p>
        )}
        {isValid &&
          Array.from({ length: leadingSets }, (_, i) => (
            <PaperSet
              key={i}
              label={`Set ${i + 1}`}
              pages={pages}
              sheets={sheets}
            />
          ))}

        {hasOverflow && (
          <>
            <div
              className="flex flex-col items-center justify-center rounded-sm border border-dashed border-gray-300 text-center text-xs text-gray-500"
              style={{
                width: itemWidth,
                height: SHEET_HEIGHT + (sheets - 1) * SHEET_OFFSET,
              }}
            >
              <span className="font-semibold text-gray-700">
                +{formatNumber(hiddenSets)}
              </span>
              <span>{hiddenSets === 1 ? "set" : "sets"}</span>
            </div>
            <PaperSet
              label={`Set ${formatNumber(copies)}`}
              pages={pages}
              sheets={sheets}
            />
          </>
        )}
      </div>

      {isValid && (
        <figcaption className="mt-4 text-gray-700">
          <strong>{plural(copies, "set")}</strong> ×{" "}
          <strong>{plural(pages, "page")}</strong> ={" "}
          <strong>{plural(total, "page")}</strong> in total
        </figcaption>
      )}
    </figure>
  )
}

interface PaperSetProps {
  label: string
  pages: number
  sheets: number
}

function PaperSet({ label, pages, sheets }: PaperSetProps) {
  const spread = (sheets - 1) * SHEET_OFFSET

  return (
    <div className="flex flex-col items-center gap-1" aria-hidden="true">
      <div
        className="relative"
        style={{ width: SHEET_WIDTH + spread, height: SHEET_HEIGHT + spread }}
      >
        {Array.from({ length: sheets }, (_, i) => {
          const depth = sheets - 1 - i // back sheets are drawn first
          const isTop = depth === 0
          return (
            <div
              key={i}
              className="absolute flex flex-col rounded-sm border border-gray-300 bg-white p-1.5 shadow-sm"
              style={{
                width: SHEET_WIDTH,
                height: SHEET_HEIGHT,
                left: depth * SHEET_OFFSET,
                top: depth * SHEET_OFFSET,
              }}
            >
              {isTop && (
                <>
                  <div className="space-y-1">
                    <div className="h-0.5 w-3/4 rounded bg-gray-300" />
                    <div className="h-0.5 w-full rounded bg-gray-200" />
                    <div className="h-0.5 w-full rounded bg-gray-200" />
                    <div className="h-0.5 w-2/3 rounded bg-gray-200" />
                  </div>
                  <span className="mt-auto text-center text-[10px] font-medium text-gray-600">
                    {formatNumber(pages)} p.
                  </span>
                </>
              )}
            </div>
          )
        })}
      </div>
      <span className="text-xs text-gray-500">{label}</span>
    </div>
  )
}
