"use client"
// TODO - Rename the component DiffExamForm to DeferredExamForm, like its file
// This form allows users to register their exams into the system.
import React from "react"

import { DocumentTextIcon, TrashIcon } from "@heroicons/react/24/outline"
import {
  Controller,
  useForm,
  useWatch,
  type SubmitHandler,
} from "react-hook-form"
import { toast } from "sonner"

import { submitAbsence } from "@/areas/deferred-exams/registration/actions"
import StudentAccommodations from "@/areas/deferred-exams/registration/components/StudentAccommodations"
import { type DiffExamFormInputs } from "@/areas/deferred-exams/registration/types"
import TabletAnswer from "@/areas/deferred-exams/shared/components/TabletAnswer"
import {
  type BoExam,
  type BoUserResponse,
} from "@/areas/deferred-exams/shared/types/bo-file"
import {
  type Accommodations,
  getStudentAccommodationsToShow,
} from "@/areas/deferred-exams/shared/utils/commission-decision"
import Checkbox from "@/components/forms/Checkbox"
import DateInput from "@/components/forms/DateInput"
import FileDropzone from "@/components/forms/FileDropZone"
import FormSection from "@/components/forms/FormSection"
import { RedAsterisk } from "@/components/forms/RedAsterisk"
import Callout from "@/components/ui/Callout"
import { isDeferredExamRegistrationOpen } from "@/lib/dates/business-days"
import { formatDateInputValue } from "@/lib/dates/date-time"
import { preventEnterSubmit } from "@/lib/forms/prevent-enter-submit"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

function getStartOfDay(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

function parseDateInputValue(value: string) {
  if (!value) return null

  const [year, month, day] = value.split("-").map(Number)
  if (!year || !month || !day) return null

  return new Date(year, month - 1, day)
}

export default function DiffExamForm() {
  const [boFileForUser, setBoFileForUser] = React.useState<BoExam[] | null>(
    null,
  )
  const [isBoFileLoading, setIsBoFileLoading] = React.useState(true)
  const [boFileError, setBoFileError] = React.useState("")
  // Rights of the student read from the BO file, null when none to show
  const [accommodations, setAccommodations] =
    React.useState<Accommodations | null>(null)
  // Tablet answer for each selected exam, asked only with the tablet right
  const [tabletAnswers, setTabletAnswers] = React.useState<
    Record<string, boolean>
  >({})
  const asksTablet = accommodations?.tablet === true

  const [isSubscribeToDiffChecked, setIsSubscribeToDiffChecked] =
    React.useState(false)

  const [isSubmitting, setIsSubmitting] = React.useState(false)

  const defaultValues: DiffExamFormInputs = {
    startingAbsenceDate: "",
    endingAbsenceDate: "",
    absenceFile: [],
    comment: "",
    diffExams: [],
  }

  const { control, handleSubmit, register, setValue, reset } =
    useForm<DiffExamFormInputs>({ defaultValues })

  const beginAbsenceDate = parseDateInputValue(
    useWatch({ control, name: "startingAbsenceDate" }),
  )
  const endAbsenceDate = parseDateInputValue(
    useWatch({ control, name: "endingAbsenceDate" }),
  )
  const selectedDiffExams = useWatch({ control, name: "diffExams" }) ?? []

  const filteredBoFileForUser = React.useMemo(() => {
    if (!boFileForUser) return null
    if (!beginAbsenceDate || !endAbsenceDate) return boFileForUser

    const rangeStart = getStartOfDay(beginAbsenceDate).getTime()
    const rangeEnd = getStartOfDay(endAbsenceDate).getTime()
    const minDate = Math.min(rangeStart, rangeEnd)
    const maxDate = Math.max(rangeStart, rangeEnd)

    return boFileForUser.filter((exam) => {
      const examDate = new Date(exam["date séance"])
      if (Number.isNaN(examDate.getTime())) return false

      const examDay = getStartOfDay(examDate).getTime()
      return examDay >= minDate && examDay <= maxDate
    })
  }, [beginAbsenceDate, boFileForUser, endAbsenceDate])

  function getExamKey(exam: BoExam) {
    return `${exam["codification matière (indépendant du plan)"]}-${exam["date séance"]}`
  }

  function handleDiffExamChange(exam: BoExam, isChecked: boolean) {
    const examKey = getExamKey(exam)
    const nextDiffExams = isChecked
      ? [...selectedDiffExams, exam]
      : selectedDiffExams.filter(
          (selectedExam) => getExamKey(selectedExam) !== examKey,
        )

    setValue("diffExams", nextDiffExams, {
      shouldDirty: true,
      shouldTouch: true,
    })
  }

  const showError = (title: string, message: string) =>
    toast.error(title, { description: message })

  React.useEffect(() => {
    register("diffExams")
  }, [register])

  const onSubmit: SubmitHandler<DiffExamFormInputs> = async (data) => {
    if (!beginAbsenceDate || !endAbsenceDate) {
      showError(
        "Date Selection Error",
        "Please select a start and end absence date.",
      )
      return
    }

    if (data.absenceFile.length === 0) {
      showError("File Error", "Please upload a valid absence file.")
      return
    }

    if (
      asksTablet &&
      data.diffExams.some(
        (exam) => tabletAnswers[getExamKey(exam)] === undefined,
      )
    ) {
      showError(
        "Tablet Error",
        "Please tell for each deferred exam if you need a tablet.",
      )
      return
    }

    setIsSubmitting(true)
    try {
      const formData = new FormData()
      formData.append("file", data.absenceFile[0])

      const res = await fetch("/api/cereal/diff-exams/upload-absence", {
        method: "POST",
        body: formData,
      })
      if (!res.ok) {
        const error = await res.json().catch(() => null)
        console.error(error)
        showError(
          "File Error",
          error?.error ??
            "An error occurred while uploading your absence file. Please try again.",
        )
        return
      }
      const { fileName } = (await res.json()) as { fileName: string }

      // The identity of the student is taken from the session by the server
      const result = await submitAbsence({
        dateFrom: new Date(data.startingAbsenceDate),
        dateTo: new Date(data.endingAbsenceDate),
        certificateFileName: fileName,
        comment: data.comment,
        exams: data.diffExams.map((exam) => ({
          examCode: exam["codification matière (indépendant du plan)"],
          examName: exam["matière (libellé fr)"],
          examDate: new Date(exam["date séance"]),
          startTime: exam["heure séance"] || null,
          endTime: exam["heure fin séance"] || null,
          tabletRequested: asksTablet ? tabletAnswers[getExamKey(exam)] : null,
        })),
      })
      if (!result.success) {
        showError("Submission Error", result.error)
        return
      }
      if (result.warning) {
        toast.warning("Absence submitted", { description: result.warning })
      } else {
        toast.success("Success", {
          description:
            "Your absence has been successfully submitted. An email has been sent to you.",
        })
      }
      reset()
      setTabletAnswers({})
      setIsSubscribeToDiffChecked(false)
    } catch (err) {
      if (reloadIfOutdatedAction(err)) return
      console.error(err)
      showError(
        "Unexpected Error",
        "An unexpected error occurred while submitting your absence.",
      )
    } finally {
      setIsSubmitting(false)
    }
  }

  // Only called on mount: isBoFileLoading starts at true and boFileError at ""
  async function getBoFile() {
    try {
      const res = await fetch("/api/cereal/diff-exams/get-bo-user", {
        method: "GET",
      })
      if (!res.ok) {
        console.error(await res.text())
        setBoFileError(
          "Unable to load BO file information. Please try again later.",
        )
        setBoFileForUser(null)
        return
      }
      const { boFile, accommodations } = (await res.json()) as BoUserResponse

      /* null when no BO file is uploaded. The rows without a date (no exam,
      or a date the server could not read) cannot be deferred. */
      const exams = boFile?.filter(
        (row): row is BoExam => row["date séance"] !== null,
      )
      const uniqueBoFile =
        exams?.filter(
          (exam, index) =>
            exams.findIndex(
              (otherExam) =>
                otherExam["codification matière (indépendant du plan)"] ===
                  exam["codification matière (indépendant du plan)"] &&
                otherExam["date séance"] === exam["date séance"],
            ) === index,
        ) ?? null

      setBoFileForUser(uniqueBoFile)
      setAccommodations(
        getStudentAccommodationsToShow(
          accommodations,
          formatDateInputValue(new Date()),
        ),
      )
    } catch (error) {
      console.error(error)
      setBoFileError(
        "Unable to load BO file information. Please try again later.",
      )
      setBoFileForUser(null)
    } finally {
      setIsBoFileLoading(false)
    }
  }

  React.useEffect(() => {
    // getBoFile only sets state after awaiting the fetch, not synchronously
    // eslint-disable-next-line react-hooks/set-state-in-effect
    getBoFile()
  }, [])

  return (
    /* "handleSubmit" will validate your inputs before invoking "onSubmit" */
    <div className="flex flex-col items-center m-4 sm:m-24">
      <form
        className="flex flex-col gap-4 w-full max-w-3xl"
        onSubmit={handleSubmit(onSubmit)}
        onKeyDown={preventEnterSubmit}
        encType="multipart/form-data"
      >
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-center sm:text-3xl">
            CePro - Absence submission & Deferred exams registration
          </h1>
          <p>
            Submit your absence certificate and, if needed, register to the
            deferred exams. All fields marked with <RedAsterisk /> are required.
          </p>
        </div>

        <FormSection number={1} title="Absence">
          <Callout>
            Fill the dates according to your proof of absence file
          </Callout>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <DateInput
              label="Absence start date"
              required
              registration={register("startingAbsenceDate")}
            />
            <DateInput
              label="Absence end date"
              required
              registration={register("endingAbsenceDate")}
            />
          </div>

          <div className="flex flex-col gap-3">
            <h2>
              Proof of absence file <RedAsterisk />
            </h2>
            <Controller
              name="absenceFile"
              control={control}
              render={({ field }) => {
                const [file] = field.value
                return file ? (
                  <div className="flex items-center justify-between gap-3 rounded-md border border-slate-300 bg-white p-3 shadow-sm">
                    <div className="flex min-w-0 items-center gap-3">
                      <DocumentTextIcon
                        className="size-6 shrink-0 text-primary-500"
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
                      className="flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-sm text-danger-600 hover:bg-danger-50 disabled:opacity-50"
                      disabled={isSubmitting}
                      onClick={() => field.onChange([])}
                    >
                      <TrashIcon className="size-4" aria-hidden="true" />
                      Remove
                    </button>
                  </div>
                ) : (
                  <FileDropzone
                    multiple={false}
                    accept=".pdf,.png,.jpg,.jpeg"
                    disabled={isSubmitting}
                    onFiles={field.onChange}
                  />
                )
              }}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="absence-comment">Remark</label>
            <textarea
              id="absence-comment"
              rows={5}
              className="p-2 border rounded-md accent-primary-500 border-slate-300"
              placeholder="Additional remarks (optional)"
              {...register("comment")}
            />
          </div>
        </FormSection>

        <FormSection number={2} title="Deferred exams">
          <Checkbox
            label="I also want to register to deferred exams"
            checked={isSubscribeToDiffChecked}
            onChange={(checked) => {
              setIsSubscribeToDiffChecked(checked)
              if (!checked) {
                // clean the exams and their answers if unchecked
                setValue("diffExams", [])
                setTabletAnswers({})
              }
            }}
          />

          {isSubscribeToDiffChecked && accommodations && (
            <StudentAccommodations accommodations={accommodations} />
          )}

          {isSubscribeToDiffChecked &&
            (!beginAbsenceDate || !endAbsenceDate ? (
              <Callout type="info">
                Please select a start and end absence date first.
              </Callout>
            ) : isBoFileLoading ? (
              <Callout type="info">Loading your exams...</Callout>
            ) : boFileError ? (
              <Callout type="error">{boFileError}</Callout>
            ) : filteredBoFileForUser?.length === 0 ? (
              <Callout type="info">No exams found for those dates.</Callout>
            ) : filteredBoFileForUser ? (
              <div className="overflow-x-auto rounded-md border border-slate-300">
                <table className="w-full border-collapse text-left text-sm">
                  <thead className="bg-slate-50">
                    <tr className="border-b border-slate-300">
                      <th className="p-2 font-semibold">Code</th>
                      <th className="p-2 font-semibold">Course name</th>
                      <th className="p-2 font-semibold">Teacher(s)</th>
                      <th className="p-2 font-semibold">Exam date</th>
                      <th className="p-2 font-semibold">
                        Subscribe to deferred exam
                      </th>
                      {asksTablet && (
                        <th className="p-2 font-semibold">
                          Tablet needed? <RedAsterisk />
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBoFileForUser.map((exam, index) => {
                      const examKey = getExamKey(exam)
                      const isExamSelected = selectedDiffExams.some(
                        (selectedExam) => getExamKey(selectedExam) === examKey,
                      )
                      const isRegistrationOpen = isDeferredExamRegistrationOpen(
                        exam["date séance"],
                      )

                      return (
                        <tr
                          className="border-b border-slate-200 last:border-b-0"
                          key={`${examKey}-${index}`}
                        >
                          <td className="p-2">
                            {exam["codification matière (indépendant du plan)"]}
                          </td>
                          <td className="p-2">
                            {exam["matière (libellé fr)"]}
                          </td>
                          <td className="p-2">
                            {exam["enseignant(s) responsable"]}
                          </td>
                          <td className="p-2">
                            {new Date(exam["date séance"]).toLocaleDateString()}
                          </td>
                          <td className="p-2 text-center">
                            {isRegistrationOpen ? (
                              <input
                                type="checkbox"
                                aria-label={`Subscribe to the deferred exam of ${exam["matière (libellé fr)"]}`}
                                className="size-5 cursor-pointer accent-primary-500"
                                checked={isExamSelected}
                                onChange={(e) =>
                                  handleDiffExamChange(exam, e.target.checked)
                                }
                              />
                            ) : (
                              <span className="block text-xs text-slate-500">
                                Registration closed
                              </span>
                            )}
                          </td>
                          {asksTablet && (
                            <td className="p-2">
                              {isExamSelected && (
                                <TabletAnswer
                                  examName={exam["matière (libellé fr)"]}
                                  name={`tablet-${examKey}`}
                                  value={tabletAnswers[examKey]}
                                  onChange={(answer) =>
                                    setTabletAnswers((answers) => ({
                                      ...answers,
                                      [examKey]: answer,
                                    }))
                                  }
                                />
                              )}
                            </td>
                          )}
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <Callout type="info">
                No BO file uploaded for the moment. Please come back later.
              </Callout>
            ))}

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
            <span>{isSubmitting ? "Submitting..." : "Submit absence"}</span>
          </button>
        </FormSection>
      </form>
    </div>
  )
}
