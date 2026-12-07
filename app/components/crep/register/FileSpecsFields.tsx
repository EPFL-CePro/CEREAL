"use client"
// Print settings of one file of a print request (copies, pages, print side, bindings, color, scan)
import {
  BookOpenIcon,
  ArrowPathIcon,
  DocumentIcon,
  DocumentTextIcon,
  ExclamationTriangleIcon,
  SwatchIcon,
} from "@heroicons/react/24/outline"

import InfoTooltip from "@/app/components/forms/InfoTooltip"
import NumberInput from "@/app/components/forms/NumberInput"
import {
  paperColors,
  paperFormats,
  printSides,
} from "@/app/lib/crep/file-specs"
import { type CrepFileSpecs } from "@/types/crepExam"

import Checkbox from "../../forms/Checkbox"
import ChoiceCards from "../../forms/ChoiceCards"

// Above this many pages, the user probably entered the total page count instead of pages per exam
const PAGES_WARNING_THRESHOLD = 32

const printSideUi: Record<
  string,
  { description?: string; icon: React.ReactNode }
> = {
  "recto-verso": {
    icon: <ArrowPathIcon className="size-5" aria-hidden="true" />,
  },
  recto: { icon: <DocumentIcon className="size-5" aria-hidden="true" /> },
}
const bindingUi: Record<
  string,
  { description?: string; icon: React.ReactNode }
> = {
  A3: { icon: <BookOpenIcon className="size-5" aria-hidden="true" /> },
  A4: { icon: <DocumentIcon className="size-5" aria-hidden="true" /> },
}

const copiesHelp = (
  <div className="space-y-2">
    <p>How many exams to print, usually one per student.</p>
    <p>
      Enter the same number whether your PDF has one exam or all of them
      already merged.
    </p>
  </div>
)

const pagesHelp = (
  <div className="space-y-2">
    <p>The pages in <strong>one</strong> exam, not the whole PDF.</p>
    <p>Example: 120 exams of 20 pages each.</p>
    <ul className="list-disc space-y-1 pl-4">
      <li>PDF with one exam (20 pages) → 20</li>
      <li>PDF with all exams merged (2,400 pages) → 20</li>
    </ul>
    <p>We split the print at this page count and staple or fold each exam.</p>
  </div>
)

const paperColorUi: Record<
  string,
  { description?: string; icon: React.ReactNode }
> = {
  greyscale: {
    icon: <DocumentTextIcon className="size-5" aria-hidden="true" />,
  },
  color: {
    description: "At your expense",
    icon: <SwatchIcon className="size-5" aria-hidden="true" />,
  },
}

interface FileSpecsFieldsProps {
  value: CrepFileSpecs
  onChange?: (specs: CrepFileSpecs) => void
  disabled?: boolean
}

export function FileSpecsFields({
  value,
  onChange,
  disabled = false,
}: FileSpecsFieldsProps) {
  function update<K extends keyof CrepFileSpecs>(
    key: K,
    fieldValue: CrepFileSpecs[K],
  ) {
    onChange?.({ ...value, [key]: fieldValue })
  }

  const showPagesWarning =
    Number(value.exam_pages) > PAGES_WARNING_THRESHOLD

  return (
    <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 accent-red-500 p-4 bg-gray-50 rounded-xl border border-gray-200">
      <h3 className="col-span-full font-semibold">Print settings</h3>
      <NumberInput
        label="Number of copies"
        help={copiesHelp}
        min={1}
        disabled={disabled}
        value={value.exam_students || ""}
        onChange={(copies) => update("exam_students", copies)}
      />
      <div className="flex flex-col gap-2">
        <NumberInput
          label="Pages per document"
          help={pagesHelp}
          min={1}
          disabled={disabled}
          value={value.exam_pages || ""}
          onChange={(pages) => update("exam_pages", pages)}
        />
        {showPagesWarning && (
          <p
            role="alert"
            className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50 p-2 text-xs text-amber-800"
          >
            <ExclamationTriangleIcon
              className="size-4 shrink-0"
              aria-hidden="true"
            />

          <span>
            Enter the pages of one exam, not the whole file. If your exam really has{" "}
            {value.exam_pages} pages, ignore this.
          </span>
          </p>
        )}
      </div>
      <div className="col-span-full">
        <ChoiceCards
          label="Print"
          disabled={disabled}
          value={value.print}
          options={printSides.map((side) => ({
            ...side,
            ...printSideUi[side.value],
          }))}
          onChange={(print) => update("print", print)}
        />
      </div>
      <div className="col-span-full">
        <ChoiceCards
          label="Bindings"
          help={
            <img
              src="/bindings.png"
              alt="Bindings example"
              className="h-auto w-full rounded"
            />
          }
          disabled={disabled}
          value={value.paper_format}
          options={paperFormats.map((format) => ({
            ...format,
            ...bindingUi[format.value],
          }))}
          onChange={(paperFormat) => update("paper_format", paperFormat)}
        />
      </div>
      <div className="col-span-full">
        <ChoiceCards
          label="Paper color"
          disabled={disabled}
          value={value.paper_color}
          options={paperColors.map((color) => ({
            ...color,
            ...paperColorUi[color.value],
          }))}
          onChange={(paperColor) => update("paper_color", paperColor)}
        />
      </div>
      <div className="col-span-full">
        <Checkbox
          label="Needs to be scanned"
          description="The CEPRO scans the papers after the exam and sends you the files."
          checked={value.need_scan}
          onChange={(checked) => update("need_scan", checked)}
        />
      </div>
    </div>
  )
}
