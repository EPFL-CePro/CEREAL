import { DocumentTextIcon, TrashIcon } from "@heroicons/react/24/outline"
import {
  type Control,
  Controller,
  type FieldArrayWithId,
  type FieldErrors,
  useFormState,
} from "react-hook-form"

import { type CrepSubscription } from "@/areas/crep/register/schemas"
import { FileSpecsFields } from "@/areas/crep/shared/components/FileSpecsFields"
import { type FileSpecsErrors } from "@/areas/crep/shared/utils/file-specs"
import FileDropzone from "@/components/forms/FileDropZone"

interface FilesAndPrintSettingsProps {
  hideFiles: boolean
  control: Control<CrepSubscription>
  // The form's `files`: one entry per file, or a single entry without file when reserved
  fields: FieldArrayWithId<CrepSubscription, "files">[]
  filesError: string | null // file-level errors only (e.g. no file attached)
  onFilesChange: (files: File[]) => void
  onRemoveFile: (index: number) => void
  showPrintPreview: boolean
}

// Print settings errors of one file, one message per field
function getSpecsErrors(
  errors: FieldErrors<CrepSubscription>,
  index: number,
): FileSpecsErrors {
  const specs = Array.isArray(errors.files)
    ? errors.files[index]?.specs
    : undefined
  return {
    exam_students: specs?.exam_students?.message,
    exam_pages: specs?.exam_pages?.message,
    paper_format: specs?.paper_format?.message,
    paper_color: specs?.paper_color?.message,
    print: specs?.print?.message,
  }
}

// FileSpecsFields edits the whole print settings object of the file at `index`
function FileSpecsController({
  control,
  index,
  showPrintPreview = false,
}: {
  control: Control<CrepSubscription>
  index: number
  showPrintPreview: boolean
}) {
  const { errors } = useFormState({ control, name: "files" })
  return (
    <Controller
      control={control}
      name={`files.${index}.specs`}
      render={({ field }) => (
        <FileSpecsFields
          value={field.value}
          onChange={field.onChange}
          errors={getSpecsErrors(errors, index)}
          showPrintPreview={showPrintPreview}
        />
      )}
    />
  )
}

export default function FilesAndPrintSettings({
  hideFiles,
  control,
  fields,
  filesError,
  onFilesChange,
  onRemoveFile,
  showPrintPreview = false,
}: FilesAndPrintSettingsProps) {
  return (
    <>
      <div className="flex flex-col gap-3">
        <h2>
          {hideFiles ? "Print settings" : "Attach exam file(s) to print"}{" "}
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
      {!hideFiles && fields.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4">
            <h3 className="font-semibold">Files ({fields.length})</h3>
            <span className="text-sm text-slate-600">
              Each file has its own print settings.
            </span>
          </div>

          {fields.map(({ id, file }, index) => (
            <div
              key={id}
              className="flex flex-col gap-3 rounded-md border border-slate-300 bg-white p-3 shadow-sm"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <DocumentTextIcon
                    className="size-6 shrink-0 text-primary-500"
                    aria-hidden="true"
                  />
                  <div className="min-w-0 text-sm">
                    <div className="truncate font-medium">{file?.name}</div>
                    {file && (
                      <div className="text-slate-500">
                        {(file.size / 1024).toFixed(1)} KB
                      </div>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  aria-label={`Remove ${file?.name}`}
                  className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-danger-600 hover:bg-danger-50"
                  onClick={() => onRemoveFile(index)}
                >
                  <TrashIcon className="size-4" aria-hidden="true" />
                  Remove
                </button>
              </div>
              <FileSpecsController
                control={control}
                index={index}
                showPrintPreview={showPrintPreview}
              />
            </div>
          ))}
        </div>
      )}

      {hideFiles && fields.length > 0 && (
        <div className="flex flex-col gap-3 rounded-md border border-slate-300 bg-white p-3">
          <span className="text-sm font-medium">File not uploaded yet</span>
          <FileSpecsController
            control={control}
            index={0}
            showPrintPreview={showPrintPreview}
          />
        </div>
      )}

      {/* No drop zone to attach it to when files are hidden */}
      {hideFiles && filesError && (
        <span role="alert" className="text-danger-600">
          {filesError}
        </span>
      )}
    </>
  )
}
