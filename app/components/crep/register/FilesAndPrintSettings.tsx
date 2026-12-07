import { DocumentTextIcon, TrashIcon } from "@heroicons/react/24/outline"

import { RedAsterisk } from "@/app/components/forms/RedAsterisk"
import { type FileSpecsErrors } from "@/app/lib/crep/file-specs"
import { type CrepFileSpecs } from "@/types/crepExam"

import { FileSpecsFields } from "./FileSpecsFields"
import FileDropzone from "../../forms/FileDropZone"

interface FilesAndPrintSettingsProps {
  hideFiles: boolean
  selectedFiles: { file: File; specs: CrepFileSpecs }[]
  reservedSpecs: CrepFileSpecs
  filesError: string | null // file-level errors only (e.g. no file attached)
  specsErrors: FileSpecsErrors[] // one entry per file card (index 0 when reserved)
  onFilesChange: (files: File[]) => void
  onRemoveFile: (index: number) => void
  onFileSpecsChange: (index: number, specs: CrepFileSpecs) => void
  onReservedSpecsChange: (specs: CrepFileSpecs) => void
}

export default function FilesAndPrintSettings({
  hideFiles,
  selectedFiles,
  reservedSpecs,
  filesError,
  specsErrors,
  onFilesChange,
  onRemoveFile,
  onFileSpecsChange,
  onReservedSpecsChange,
}: FilesAndPrintSettingsProps) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h2>
          {hideFiles ? "Print settings" : "Attach exam file(s) to print"}{" "}
          <RedAsterisk />
        </h2>
        {!hideFiles && (
          <FileDropzone
            onFiles={onFilesChange}
            accept=".pdf"
            error={filesError}
          />
        )}
      </div>

      {/* One card per file, with its own print settings */}
      {!hideFiles && selectedFiles.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="font-semibold">Files ({selectedFiles.length})</h3>
            <span className="text-sm text-slate-600">
              Each file has its own print settings.
            </span>
          </div>

          {selectedFiles.map(({ file, specs }, index) => (
            <div
              key={file.name}
              className="flex flex-col gap-3 rounded-md border border-slate-300 bg-white p-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <DocumentTextIcon
                    className="size-6 shrink-0 text-red-500"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-sm">
                    <div className="truncate font-medium">{file.name}</div>
                    <div className="text-slate-500">
                      {(file.size / 1024).toFixed(1)} KB
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${file.name}`}
                  className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-red-600 hover:bg-red-50"
                  onClick={() => onRemoveFile(index)}
                >
                  <TrashIcon className="size-4" aria-hidden="true" />
                  Remove
                </button>
              </div>
              <FileSpecsFields
                value={specs}
                onChange={(nextSpecs) => onFileSpecsChange(index, nextSpecs)}
                errors={specsErrors[index]}
              />
            </div>
          ))}
        </div>
      )}

      {hideFiles && (
        <div className="flex flex-col gap-3 rounded-md border border-slate-300 bg-white p-3">
          <span className="text-sm font-medium">File not uploaded yet</span>
          <FileSpecsFields
            value={reservedSpecs}
            onChange={onReservedSpecsChange}
            errors={specsErrors[0]}
          />
        </div>
      )}

      {/* No drop zone to attach it to when files are hidden */}
      {hideFiles && filesError && (
        <span role="alert" className="text-red-600">
          {filesError}
        </span>
      )}
    </>
  )
}
