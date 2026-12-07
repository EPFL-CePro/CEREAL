"use client"

// Print settings of one file of a print request (copies, pages, print side, bindings, color, scan)
import Image from "next/image"

import {
  BookOpenIcon,
  ArrowPathIcon,
  DocumentIcon,
  DocumentTextIcon,
  SwatchIcon,
} from "@heroicons/react/24/outline"

import NumberInput from "@/app/components/forms/NumberInput"
import {
  type FileSpecsErrors,
  paperColors,
  paperFormats,
  printSides,
} from "@/app/lib/crep/file-specs"
import { type CrepFileSpecs } from "@/types/crepExam"

import bindings from "./bindings.png"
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
    <p>How many copies of this document to print, e.g. one per student.</p>
    <p>
      Enter the same number whether your PDF has one copy of the document or all
      copies already merged.
    </p>
  </div>
)

const pagesHelp = (
  <div className="space-y-2">
    <p>
      The pages in <strong>one</strong> copy of the document, not the whole PDF.
    </p>
    <p>Example: 120 copies of a 20-page document.</p>
    <ul className="list-disc space-y-1 pl-4">
      <li>PDF with one copy (20 pages) → 20</li>
      <li>PDF with all copies merged (2,400 pages) → 20</li>
    </ul>
    <p>We split the print at this page count and staple or fold each copy.</p>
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
  errors?: FileSpecsErrors
  disabled?: boolean
}

export function FileSpecsFields({
  value,
  onChange,
  errors = {},
  disabled = false,
}: FileSpecsFieldsProps) {
  function update<K extends keyof CrepFileSpecs>(
    key: K,
    fieldValue: CrepFileSpecs[K],
  ) {
    onChange?.({ ...value, [key]: fieldValue })
  }

  const showPagesWarning = Number(value.exam_pages) > PAGES_WARNING_THRESHOLD

  return (
    <div className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2 accent-red-500 p-4 bg-gray-50 rounded-xl border border-gray-200">
      <h3 className="col-span-full font-semibold">Print settings</h3>

      <NumberInput
        required
        label="Number of copies"
        error={errors.exam_students}
        help={copiesHelp}
        min={1}
        disabled={disabled}
        value={value.exam_students || ""}
        onChange={(copies) => update("exam_students", copies)}
      />

      <NumberInput
        required
        label="Pages per document"
        error={errors.exam_pages}
        help={pagesHelp}
        warning={
          showPagesWarning &&
          `Enter the pages of one copy, not the whole file. If your document really has ${value.exam_pages} pages, ignore this.`
        }
        min={1}
        disabled={disabled}
        value={value.exam_pages || ""}
        onChange={(pages) => update("exam_pages", pages)}
      />

      <div className="col-span-full">
        <ChoiceCards
          label="Print"
          error={errors.print}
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
          error={errors.paper_format}
          help={
            <Image
              src={bindings}
              alt="Bindings options"
              className="block h-auto w-80 rounded"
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
          error={errors.paper_color}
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
          disabled={disabled}
        />
      </div>
    </div>
  )
}
