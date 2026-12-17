"use client"
// This form allows users to register their exams into the system.
import { useState } from "react"

import { zodResolver } from "@hookform/resolvers/zod"
import { type User } from "next-auth"
import { useFieldArray, useForm, type SubmitHandler } from "react-hook-form"
import { toast } from "sonner"

import Checkbox from "@/components/forms/Checkbox"
import DateInput from "@/components/forms/DateInput"
import Callout from "@/components/ui/Callout"
import { useConfirm } from "@/components/ui/ConfirmProvider"
import FilesAndPrintSettings from "@/features/crep/components/register/FilesAndPrintSettings"
import {
  type CrepSubscription,
  crepSubscriptionSchema,
} from "@/features/crep/schema"
import { type RegisteredStatus } from "@/features/crep/utils/exam-status"
import { defaultFileSpecs } from "@/features/crep/utils/file-specs"
import { countPdfPages } from "@/features/crep/utils/pdf-pages"
import { limitTextToLines } from "@/features/crep/utils/remark-lines"
import {
  getPreviousBusinessDay,
  isDeliveryTooSoon,
  MIN_BUSINESS_DAYS_BEFORE_DELIVERY,
} from "@/lib/dates/business-days"
import { focusFirstError } from "@/lib/forms/focus-first-error"
import { preventEnterSubmit } from "@/lib/forms/prevent-enter-submit"

import FormSection from "../../../../components/forms/FormSection"
import ReactSelect from "../../../../components/forms/ReactSelect"
import { RedAsterisk } from "../../../../components/forms/RedAsterisk"
import TextInput from "../../../../components/forms/TextInput"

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
    formState: { errors, isSubmitted },
    setError,
    clearErrors,
    reset,
    setValue,
    getValues,
  } = useForm<CrepSubscription>({
    resolver: zodResolver(crepSubscriptionSchema),
    // focusFirstError focuses the first invalid field in page order instead
    shouldFocusError: false,
    defaultValues: {
      contact: user.sciper,
      authorizedPersons: [],
      remark: "",
      isReserved: false,
      files: [],
    },
  })
  // One card per file, each file having its own print settings.
  // A reserved exam has a single entry without file (files are uploaded later).
  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: "files",
  })
  const [filesError, setFilesError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [hideFiles, setHideFiles] = useState(false)

  const confirm = useConfirm()

  const handleFilesChange = (newFiles: File[]) => {
    if (newFiles.length === 0) return
    const current = getValues("files")

    // Two files of the same exam can not have the same name (they are stored in the same folder)
    const isTaken = (name: string, files: { file: File | null }[]) =>
      files.some((selected) => selected.file?.name === name)
    const duplicates = newFiles.filter((file) => isTaken(file.name, current))
    const added: File[] = []
    newFiles.forEach((file) => {
      if (
        isTaken(file.name, current) ||
        added.some((a) => a.name === file.name)
      )
        return
      added.push(file)
    })

    // Print settings are pre-filled with the ones of the previous file
    const previousSpecs = current.at(-1)?.specs ?? defaultFileSpecs
    append(added.map((file) => ({ file, specs: { ...previousSpecs } })))

    // The page count read from the PDF takes precedence over the inherited one
    added.forEach(async (file) => {
      const pages = await countPdfPages(file)
      if (pages === null) return
      const index = getValues("files").findIndex((f) => f.file === file)
      if (index < 0) return
      setValue(`files.${index}.specs.exam_pages`, pages, {
        shouldValidate: isSubmitted,
      })
    })

    setFilesError(
      duplicates.length > 0
        ? `A file with the same name has already been selected : ${duplicates.map((file) => file.name).join(", ")}. Please rename it before adding it.`
        : null,
    )
  }

  const handleRemoveFile = (index: number) => {
    remove(index)
    setFilesError(
      fields.length === 1 ? "Please upload at least one file" : null,
    )
  }

  // File-level errors only (duplicate name, no file...); print settings errors
  // are shown by their own inputs. Errors of the whole array are in `root`.
  const filesErrorMessage =
    filesError ?? errors.files?.root?.message ?? errors.files?.message ?? null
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
        warning?: string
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
      // The route only returns a warning when the confirmation email is not sent
      const isEmailSent = !result.warning

      if (status === "registered-warning") {
        toast.warning("REQUIRES ATTENTION - Registration Successful", {
          description: `Your exam ${examCode} has been registered, but with a delivery date that is inferior to ${MIN_BUSINESS_DAYS_BEFORE_DELIVERY} business days from today. ${isEmailSent ? "An email has been sent to you as a confirmation." : "The confirmation email could not be sent."} The CePro team can contact you at any time to discuss about your situation.`,
          duration: 15000,
          closeButton: true,
        })
      } else if (status === "registered-error") {
        toast.error("REQUIRES ATTENTION - REGISTRATION ERROR", {
          description: `You filled the form correctly, but due to a printing planning extremely full or too tight delays, we could not determine a printing session for your exam. The CePro team will contact you as soon as possible to discuss about your situation. ${isEmailSent ? "An email has been sent to you and the CePro team as information." : "The information email to you and the CePro team could not be sent."}`,
          duration: 15000,
          closeButton: true,
        })
      } else if (isEmailSent) {
        toast.success("Registration Successful", {
          description: `Your Exam ${examCode} has been registered and a confirmation has been sent to your email.`,
        })
      } else {
        toast.warning("Registration Successful", {
          description: `Your Exam ${examCode} has been registered, but the confirmation email could not be sent.`,
        })
      }
      reset()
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
        onSubmit={handleSubmit(onSubmit, () => {
          focusFirstError()
          toast.error("Form error", {
            description: "Please check the form for errors.",
          })
        })}
        onKeyDown={preventEnterSubmit}
        encType="multipart/form-data"
      >
        {/* register your input into the hook by invoking the "register" function */}
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-center sm:text-3xl">
            CePro - Exam Printing Order
          </h1>
          <p className="text-center">
            Order printed copies of an exam for your class. All fields marked
            with <RedAsterisk /> are required.
          </p>
        </div>

        <FormSection number={1} title="Exam and dates">
          <ReactSelect
            required
            control={control}
            label="Select your exam"
            error={errors.course?.message}
            placeholder="Select course..."
            name={"course"}
            isMultiChoice={false}
            containCourses={true}
            instanceId={1}
          />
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
              label="Book now, add file(s) later"
              checked={hideFiles}
              onChange={(checked) => {
                setHideFiles(checked)
                setValue("isReserved", checked)
                setFilesError(null)
                // A reserved exam has one set of print settings and no file yet
                replace(
                  checked ? [{ file: null, specs: defaultFileSpecs }] : [],
                )
                // The errors were for the other mode
                clearErrors("files")
              }}
            />
          )}
          <FilesAndPrintSettings
            hideFiles={hideFiles}
            control={control}
            fields={fields}
            filesError={filesErrorMessage}
            onFilesChange={handleFilesChange}
            onRemoveFile={handleRemoveFile}
            showPrintPreview={true}
          />
        </FormSection>
        <FormSection number={3} title="Billing and pickup">
          <Callout type="info">
            Contact your administration if you dont know your financial center.
          </Callout>

          <TextInput
            required
            label="Financial Center"
            error={errors.financialCenter?.message}
            placeholder="1234"
            maxLength={8}
            registration={register("financialCenter")}
          />

          <ReactSelect
            required
            label="Contact"
            error={errors.contact?.message}
            control={control}
            placeholder="Select contact..."
            name={"contact"}
            isMultiChoice={false}
            instanceId={2}
          />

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
            error={
              errors.authorizedPersons?.message ??
              (Array.isArray(errors.authorizedPersons)
                ? errors.authorizedPersons.find(Boolean)?.message
                : undefined)
            }
            placeholder="Select authorized persons..."
            name={"authorizedPersons"}
            isMultiChoice={true}
            instanceId={3}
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
