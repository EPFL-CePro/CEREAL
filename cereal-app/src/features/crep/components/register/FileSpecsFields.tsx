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

import NumberInput from "@/components/forms/NumberInput"
import { type CrepFileSpecs } from "@/features/crep/types"
import {
  type FileSpecsErrors,
  paperColors,
  paperFormats,
  printSides,
} from "@/features/crep/utils/file-specs"

import bindings from "./bindings.png"
import PrintPreview from "./PrintPreview"
import Checkbox from "../../../../components/forms/Checkbox"
import ChoiceCards from "../../../../components/forms/ChoiceCards"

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
    <p>
      How many <strong>complete sets</strong> of the document to print. For an
      exam, this is usually one per student.
    </p>
    <p>Example: 120 sets of a 20-page document.</p>
    <ul className="list-disc space-y-1 pl-4">
      <li>PDF with one set (20 pages) → 120</li>
      <li>PDF with all sets merged (2,400 pages) → 120</li>
    </ul>
  </div>
)

const pagesHelp = (
  <div className="space-y-2">
    <p>
      The pages in <strong>one</strong> complete set, not the whole PDF.
    </p>
    <p>Example: 120 sets of a 20-page document.</p>
    <ul className="list-disc space-y-1 pl-4">
      <li>PDF with one set (20 pages) → 20</li>
      <li>PDF with all sets merged (2,400 pages) → 20</li>
    </ul>
    <p>We split the print at this page count and staple or fold each set.</p>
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
  showPrintPreview?: boolean
}

export function FileSpecsFields({
  value,
  onChange,
  errors = {},
  disabled = false,
  showPrintPreview = false,
}: FileSpecsFieldsProps) {
  function update<K extends keyof CrepFileSpecs>(
    key: K,
    fieldValue: CrepFileSpecs[K],
  ) {
    onChange?.({ ...value, [key]: fieldValue })
  }

  const pages = Number(value.exam_pages)
  const needsMultipleOfFour = value.paper_format === "A3"

  const pagesWarnings = [
    pages > PAGES_WARNING_THRESHOLD &&
      `Enter the pages of one set, not the whole file. If your document really has ${pages} pages, ignore this.`,
    // Skip if the submit error for this field is already showing
    !errors.exam_pages &&
      needsMultipleOfFour &&
      pages > 0 &&
      pages % 4 !== 0 &&
      `For A3 booklets, the page count must be a multiple of 4. Add blank pages to reach ${Math.ceil(pages / 4) * 4}.`,
  ].filter(Boolean)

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
        warning={pagesWarnings.length > 0 && pagesWarnings.join(" ")}
        min={1}
        disabled={disabled}
        value={value.exam_pages || ""}
        onChange={(pages) => update("exam_pages", pages)}
      />

      {showPrintPreview ? (
        <div className="col-span-full">
          <PrintPreview
            copies={Number(value.exam_students)}
            pages={Number(value.exam_pages)}
          />
        </div>
      ) : null}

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
