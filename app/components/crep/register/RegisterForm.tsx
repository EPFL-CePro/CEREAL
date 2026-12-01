"use client"
// This form allows users to register their exams into the system.
import { useState } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { type User } from "next-auth"
import { useForm, type SubmitHandler } from "react-hook-form"
import { toast } from "sonner"

import FilesAndPrintSettings from "@/app/components/crep/register/FilesAndPrintSettings"
import Checkbox from "@/app/components/forms/Checkbox"
import DateInput from "@/app/components/forms/DateInput"
import { FieldError } from "@/app/components/forms/FieldError"
import Callout from "@/app/components/ui/Callout"
import { useConfirm } from "@/app/components/ui/ConfirmProvider"
import { type RegisteredStatus } from "@/app/lib/crep/exam-status"
import { defaultFileSpecs } from "@/app/lib/crep/file-specs"
import { countPdfPages } from "@/app/lib/crep/pdf-pages"
import { limitTextToLines } from "@/app/lib/crep/remark-lines"
import {
  type CrepSubscription,
  crepSubscriptionSchema,
} from "@/app/lib/crep-subscription/schema"
import {
  getPreviousBusinessDay,
  isDeliveryTooSoon,
  MIN_BUSINESS_DAYS_BEFORE_DELIVERY,
} from "@/app/lib/dates/business-days"
import { preventEnterSubmit } from "@/app/lib/forms/prevent-enter-submit"
import { type CrepFileSpecs } from "@/types/crepExam"

import FormSection from "../../forms/FormSection"
import ReactSelect from "../../forms/ReactSelect"
import { RedAsterisk } from "../../forms/RedAsterisk"

interface RegisterProps {
  user: AppUser
}

interface AppUser extends User {
  isAdmin?: boolean
  sciper: string
}

export default function RegisterForm({ user }: RegisterProps) {
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
    setError,
    clearErrors,
    reset,
    setValue,
  } = useForm<CrepSubscription>({
    resolver: zodResolver(crepSubscriptionSchema),
    defaultValues: {
      contact: user.sciper,
      authorizedPersons: [],
      remark: "",
      isReserved: false,
      files: [],
    },
  })
  // One card per file, each file having its own print settings
  const [selectedFiles, setSelectedFiles] = useState<
    { file: File; specs: CrepFileSpecs }[]
  >([])
  // Print settings of a reserved exam, whose files are not uploaded yet
  const [reservedSpecs, setReservedSpecs] =
    useState<CrepFileSpecs>(defaultFileSpecs)
  const [filesError, setFilesError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [hideFiles, setHideFiles] = useState(false)

  const confirm = useConfirm()

  const handleFilesChange = (newFiles: File[]) => {
    if (newFiles.length === 0) return
    clearErrors("files")

    // Two files of the same exam can not have the same name (they are stored in the same folder)
    const duplicates = newFiles.filter((file) =>
      selectedFiles.some((selected) => selected.file.name === file.name),
    )
    const merged = [...selectedFiles]
    newFiles.forEach((file) => {
      if (merged.some((selected) => selected.file.name === file.name)) return
      // Print settings are pre-filled with the ones of the previous file
      const previousSpecs =
        merged.length > 0 ? merged[merged.length - 1].specs : defaultFileSpecs
      merged.push({ file, specs: { ...previousSpecs } })
    })
    setSelectedFiles(merged)

    // The page count read from the PDF takes precedence over the inherited one
    newFiles.forEach(async (file) => {
      const pages = await countPdfPages(file)
      if (pages === null) return
      setSelectedFiles((prev) =>
        prev.map((selected) =>
          selected.file === file
            ? { ...selected, specs: { ...selected.specs, exam_pages: pages } }
            : selected,
        ),
      )
    })

    setFilesError(
      duplicates.length > 0
        ? `A file with the same name has already been selected : ${duplicates.map((file) => file.name).join(", ")}. Please rename it before adding it.`
        : null,
    )
  }

  const handleRemoveFile = (index: number) => {
    const updated = selectedFiles.filter((_, i) => i !== index)
    setSelectedFiles(updated)
    clearErrors("files")
    setFilesError(
      updated.length === 0 ? "Please upload at least one file" : null,
    )
  }

  const handleFileSpecsChange = (index: number, specs: CrepFileSpecs) => {
    clearErrors("files")
    setSelectedFiles((prev) =>
      prev.map((selected, i) =>
        i === index ? { ...selected, specs } : selected,
      ),
    )
  }
  // The files are still kept in local state: they are copied into the form just before the validation
  const syncFilesToForm = () => {
    setValue("isReserved", hideFiles)
    setValue(
      "files",
      hideFiles ? [{ file: null, specs: reservedSpecs }] : selectedFiles,
    )
  }

  // First print settings error of the files, prefixed by the file name
  const fileErrors = Array.isArray(errors.files) ? errors.files : []
  const fileErrorIndex = fileErrors.findIndex((error) => error?.specs)
  const fileSpecsErrors = fileErrors[fileErrorIndex]?.specs
  const fileSpecsError =
    fileSpecsErrors?.exam_students?.message ??
    fileSpecsErrors?.exam_pages?.message
  // A reserved exam has no file yet: only the print settings error is shown
  const fileSpecsErrorMessage =
    fileSpecsError && !hideFiles && selectedFiles[fileErrorIndex]
      ? `${selectedFiles[fileErrorIndex].file.name} : ${fileSpecsError}`
      : fileSpecsError
  const filesErrorMessage =
    filesError ?? errors.files?.message ?? fileSpecsErrorMessage

  const onSubmit: SubmitHandler<CrepSubscription> = async (data) => {
    if (isDeliveryTooSoon(data.desiredDeliveryDate)) {
      const confirmed = await confirm(
        `There must be at least ${MIN_BUSINESS_DAYS_BEFORE_DELIVERY} business days between today and the desired delivery date.\n\nDo you still want to submit your exam?`,
      )
      if (!confirmed) {
        return
      }
    }

    setIsSubmitting(true)

    try {
      // The PDFs can not be in the JSON: they are sent apart, in the same order as `files`
      const formData = new FormData()
      formData.append(
        "data",
        JSON.stringify({
          ...data,
          files: data.files.map(({ specs }) => ({ specs })),
        }),
      )
      data.files.forEach(({ file }) => {
        if (file) formData.append("files", file)
      })

      const res = await fetch("/api/crep", { method: "POST", body: formData })
      const result: {
        success: boolean
        error?: string
        fieldErrors?: Record<string, string[]>
        examCode?: string
        status?: RegisteredStatus
      } = await res.json()

      if (!result.success) {
        // Errors found by the server (e.g. a financial center that does not exist) are shown under their field
        Object.entries(result.fieldErrors ?? {}).forEach(([field, messages]) =>
          setError(field as keyof CrepSubscription, { message: messages[0] }),
        )
        toast.error(
          result.error ?? "An error occurred while registering your exam.",
        )
        return
      }
      const { examCode, status } = result

      if (status === "registered-warning") {
        toast.warning("REQUIRES ATTENTION - Registration Successful", {
          description: `Your exam ${examCode} has been registered, but with a delivery date that is inferior to ${MIN_BUSINESS_DAYS_BEFORE_DELIVERY} business days from today. An email has been sent to you as a confirmation. The CePro team can contact you at any time to discuss about your situation.`,
          duration: 15000,
          closeButton: true,
        })
      } else if (status === "registered-error") {
        toast.error("REQUIRES ATTENTION - REGISTRATION ERROR", {
          description:
            "You filled the form correctly, but due to a printing planning extremely full or too tight delays, we could not determine a printing session for your exam. The CePro team will contact you as soon as possible to discuss about your situation. An email has been sent to you and the CePro team as information.",
          duration: 15000,
          closeButton: true,
        })
      } else {
        toast.success("Registration Successful", {
          description: `Your Exam ${examCode} has been registered and a confirmation has been sent to your email.`,
        })
      }
      reset()
      setSelectedFiles([])
      setReservedSpecs(defaultFileSpecs)
      setFilesError(null)
      clearErrors()
    } catch (err) {
      console.error(err)
      toast.error("An unexpected error occurred while registering the exam.")
    } finally {
      setIsSubmitting(false)
      setHideFiles(false)
    }
  }

  const remarkField = register("remark")

  return (
    /* "handleSubmit" will validate your inputs before invoking "onSubmit" */
    <div className="flex flex-col items-center m-4 sm:m-24">
      <form
        className="flex flex-col gap-4 w-full max-w-3xl"
        onSubmit={(e) => {
          syncFilesToForm()
          return handleSubmit(onSubmit, () => {
            toast.error("Form error", {
              description: "Please check the form for errors.",
            })
          })(e)
        }}
        onKeyDown={preventEnterSubmit}
        encType="multipart/form-data"
      >
        {/* register your input into the hook by invoking the "register" function */}
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-center sm:text-3xl">
            CePro - Exam Printing Order
          </h1>
          <p>
            Order printed copies of an exam for your class. All fields marked
            with <RedAsterisk /> are required.
          </p>
        </div>

        <FormSection number={1} title="Exam and dates">
          <ReactSelect
            required
            control={control}
            label="Select your exam"
            placeholder="Select course..."
            name={"course"}
            isMultiChoice={false}
            containCourses={true}
            instanceId={1}
          />
          <FieldError message={errors.course?.message} />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateInput
              label="Exam Date"
              required
              registration={register("examDate", {
                // The desired delivery date is the business day before the exam
                onChange: (e) =>
                  setValue(
                    "desiredDeliveryDate",
                    getPreviousBusinessDay(e.target.value),
                    { shouldDirty: true, shouldValidate: true },
                  ),
              })}
              error={errors.examDate?.message}
            />
            <DateInput
              label="Desired delivery date"
              required
              registration={register("desiredDeliveryDate")}
              error={errors.desiredDeliveryDate?.message}
            />
          </div>
        </FormSection>
        <FormSection number={2} title="Files and Print settings">
          {user.isAdmin && (
            <Checkbox
              label="Reserved, no files yet"
              description="The exam is booked, the files can be added later."
              checked={hideFiles}
              onChange={(checked) => {
                setHideFiles(checked)
                setFilesError(null)
                // The errors were for the other mode
                clearErrors("files")
              }}
            />
          )}
          <FilesAndPrintSettings
            hideFiles={hideFiles}
            selectedFiles={selectedFiles}
            reservedSpecs={reservedSpecs}
            filesError={filesErrorMessage || null}
            onFilesChange={handleFilesChange}
            onRemoveFile={handleRemoveFile}
            onFileSpecsChange={handleFileSpecsChange}
            onReservedSpecsChange={(specs) => {
              setReservedSpecs(specs)
              clearErrors("files")
            }}
          />
        </FormSection>
        <FormSection number={3} title="Billing and pickup">
          <label htmlFor="financial-center">
            Financial Center <RedAsterisk />
          </label>
          <Callout type="info">
            Contact your administration if you dont know your financial center.
          </Callout>
          <input
            id="financial-center"
            className="mb-2 p-2 border rounded-md accent-red-500 border-slate-300"
            type="text"
            placeholder="1234"
            maxLength={8}
            {...register("financialCenter")}
          />
          <FieldError message={errors.financialCenter?.message} />
          <ReactSelect
            required
            control={control}
            label="Contact"
            placeholder="Select contact..."
            name={"contact"}
            isMultiChoice={false}
            instanceId={2}
          />
          <FieldError message={errors.contact?.message} />
          <Callout type="warning">
            Only the persons that will be selected here will be authorized to
            come pick up the exam at the Repro.
            <br />
            The Repro will ask for the Camipro of the person that came to pick
            up the exam.
            <br />
            The Repro has the right to not give the exam to the person if they
            are not selected in this list.
          </Callout>
          <ReactSelect
            control={control}
            label="Authorized persons"
            placeholder="Select authorized persons..."
            name={"authorizedPersons"}
            isMultiChoice={true}
            instanceId={3}
          />
          <FieldError
            message={
              errors.authorizedPersons?.message ??
              (Array.isArray(errors.authorizedPersons)
                ? errors.authorizedPersons.find(Boolean)?.message
                : undefined)
            }
          />
          <label>Additional remarks</label>
          <textarea
            className="mb-2 p-2 border rounded-md accent-red-500 border-slate-300"
            {...remarkField}
            placeholder="Additional remarks (optional)"
            onChange={(e) => {
              e.target.value = limitTextToLines(e.target.value)
              remarkField.onChange(e)
              setValue("remark", e.target.value, {
                shouldDirty: true,
                shouldValidate: true,
              })
            }}
          />

          <button
            className="btn btn-primary flex items-center justify-center gap-2 hover:cursor-pointer disabled:cursor-wait disabled:opacity-80"
            type="submit"
            disabled={isSubmitting}
          >
            {isSubmitting && (
              <span
                className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                aria-hidden="true"
              />
            )}
            <span>
              {isSubmitting ? "Submitting..." : "Submit exam registration"}
            </span>
          </button>
        </FormSection>
      </form>
    </div>
  )
}
