"use client"

import { useEffect, useRef, useState } from "react"

import { useRouter } from "next/navigation"

import { createPortal } from "react-dom"

import {
  getSentConvocationsOfDay,
  sendConvocations,
  startMailing,
} from "@/areas/deferred-exams/mailing/actions"
import { ColumnMappingFields } from "@/areas/deferred-exams/mailing/components/ColumnMappingFields"
import { ConvocationPreview } from "@/areas/deferred-exams/mailing/components/ConvocationPreview"
import { MailingResults } from "@/areas/deferred-exams/mailing/components/MailingResults"
import { MailingRowsTable } from "@/areas/deferred-exams/mailing/components/MailingRowsTable"
import {
  type CheckedMailingRow,
  type ConvocationResult,
  type MailingMapping,
} from "@/areas/deferred-exams/mailing/types"
import { checkMailingRows } from "@/areas/deferred-exams/mailing/utils/check-rows"
import {
  getDefaultMapping,
  getMissingFields,
  type MailingFile,
  readMailingFile,
  readMailingRows,
} from "@/areas/deferred-exams/mailing/utils/mailing-file"
import { sendInBatches } from "@/areas/deferred-exams/mailing/utils/send-in-batches"
import FileDropzone from "@/components/forms/FileDropZone"
import Callout from "@/components/ui/Callout"
import { useConfirm } from "@/components/ui/ConfirmProvider"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

type Step = "file" | "columns" | "check" | "sending" | "done"

type UploadedFile = MailingFile & { name: string }

const canSend = ({ status }: CheckedMailingRow) =>
  status === "ready" || status === "changed"

const formatDate = (date: string) => date.split("-").reverse().join(".")

/* Sends the convocations of a day to the students, one email per row of an xlsx
file: upload, choice of the columns, check of the rows with a preview, sending.
Nothing is kept of the file: only what is sent is recorded. */
export default function MailingModal({
  dayId,
  examDate,
  onClose,
}: {
  dayId: number
  examDate: string // YYYY-MM-DD
  onClose: () => void
}) {
  const router = useRouter()
  const confirm = useConfirm()
  const dialogRef = useRef<HTMLDialogElement>(null)

  const [step, setStep] = useState<Step>("file")
  const [error, setError] = useState<string | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [file, setFile] = useState<UploadedFile | null>(null)
  const [mapping, setMapping] = useState<MailingMapping | null>(null)
  const [rows, setRows] = useState<CheckedMailingRow[]>([])
  const [selected, setSelected] = useState<Set<number>>(new Set())
  const [previewed, setPreviewed] = useState<number | null>(null)
  const [results, setResults] = useState<ConvocationResult[]>([])
  const [stopReason, setStopReason] = useState<string | null>(null)

  const isSending = step === "sending"
  const sendableRows = rows.filter(canSend)

  // showModal() to be displayed above the page
  useEffect(() => {
    dialogRef.current?.showModal()
  }, [])

  // Leaving the page would stop the sending
  useEffect(() => {
    if (!isSending) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [isSending])

  async function openFile([uploaded]: File[]) {
    if (!uploaded) return
    setError(null)
    if (!uploaded.name.toLowerCase().endsWith(".xlsx")) {
      setError("Please choose an Excel file (.xlsx).")
      return
    }
    try {
      const read = readMailingFile(await uploaded.arrayBuffer())
      if (read.columns.length === 0) {
        setError("The first sheet of this file is empty.")
        return
      }
      setFile({ ...read, name: uploaded.name })
      setMapping(getDefaultMapping(read.columns))
      setStep("columns")
    } catch (err) {
      console.error(err)
      setError("This file could not be read.")
    }
  }

  // Also used after a sending, to see what is left
  async function checkRows() {
    if (!file || !mapping) return
    setError(null)
    const read = readMailingRows(file, mapping)
    if (read.length === 0) {
      setError("This file has no row under the titles of the columns.")
      return
    }

    setIsBusy(true)
    try {
      const result = await getSentConvocationsOfDay(dayId)
      if (!result.success) {
        setError(result.error)
        return
      }
      const checked = checkMailingRows(read, examDate, result.sent)
      setRows(checked)
      // The changed ones are only sent again when the admin asks for it
      setSelected(
        new Set(
          checked
            .filter(({ status }) => status === "ready")
            .map(({ rowNumber }) => rowNumber),
        ),
      )
      setPreviewed(checked.find(canSend)?.rowNumber ?? null)
      setStep("check")
    } catch (err) {
      if (reloadIfOutdatedAction(err)) return
      console.error(err)
      setError("The convocations already sent could not be loaded.")
    } finally {
      setIsBusy(false)
    }
  }

  async function send() {
    if (!file) return
    const toSend = sendableRows.filter(({ rowNumber }) =>
      selected.has(rowNumber),
    )
    const leftOut = rows.length - toSend.length
    const isConfirmed = await confirm(
      `Send ${toSend.length} convocation(s) for ${formatDate(examDate)}?\n\n` +
        `${leftOut > 0 ? `${leftOut} row(s) of the file will not be sent.\n\n` : ""}` +
        "The students receive the emails immediately.",
    )
    if (!isConfirmed) return

    setError(null)
    setIsBusy(true)
    try {
      const mailing = await startMailing({
        dayId,
        fileName: file.name,
        rowCount: toSend.length,
      })
      if (!mailing.success) {
        setError(mailing.error)
        return
      }

      setResults([])
      setStopReason(null)
      setStep("sending")
      setStopReason(
        await sendInBatches(
          toSend.map(({ rowNumber, values, status }) => ({
            rowNumber,
            values,
            resend: status === "changed",
          })),
          (batch) => sendConvocations(mailing.mailingId, batch),
          (batchResults) =>
            setResults((previous) => [...previous, ...batchResults]),
        ),
      )
      setStep("done")
    } catch (err) {
      setStep("done")
      setStopReason(
        "The sending was interrupted: some of the last emails may have been sent. Check the list again before you go on.",
      )
      if (reloadIfOutdatedAction(err)) return
      console.error(err)
    } finally {
      setIsBusy(false)
      router.refresh()
    }
  }

  function selectRow(rowNumber: number, isSelected: boolean) {
    setSelected((previous) => {
      const next = new Set(previous)
      if (isSelected) next.add(rowNumber)
      else next.delete(rowNumber)
      return next
    })
  }

  function selectReady(isSelected: boolean) {
    for (const { rowNumber, status } of rows) {
      if (status === "ready") selectRow(rowNumber, isSelected)
    }
  }

  const sentCount = results.filter(({ status }) => status === "sent").length

  // Outside the <summary> of the day in the DOM: clicking here must not fold it
  return createPortal(
    <dialog
      ref={dialogRef}
      className={`fixed inset-0 m-auto max-h-[90vh] w-full rounded-xl p-0 drop-shadow-2xl backdrop:backdrop-blur-xs ${step === "check" ? "max-w-7xl" : "max-w-2xl"}`}
      onCancel={(event) => {
        if (isSending) event.preventDefault()
      }}
      onClose={() => {
        // Escape pressed twice closes it anyway
        if (isSending) dialogRef.current?.showModal()
        else onClose()
      }}
    >
      <div className="flex max-h-[90vh] flex-col gap-4 bg-background p-6 text-foreground">
        <div>
          <h4 className="text-lg font-semibold">Send mail to students</h4>
          <p className="text-sm text-slate-500">
            Deferred exams of {formatDate(examDate)}
            {file && ` · ${file.name}`}
          </p>
        </div>

        {error && <Callout type="error">{error}</Callout>}

        {step === "file" && (
          <FileDropzone
            accept=".xlsx"
            hint="Excel file (.xlsx) with one row per student and exam, e.g. the export of this day with the rooms."
            multiple={false}
            onFiles={(files) => void openFile(files)}
          />
        )}

        {step === "columns" && file && mapping && (
          <div className="min-h-0 overflow-y-auto">
            <p className="mb-2 text-sm text-slate-600">
              Choose the column of the file for each data.
            </p>
            <ColumnMappingFields
              columns={file.columns}
              mapping={mapping}
              onChange={(field, column) =>
                setMapping({ ...mapping, [field]: column })
              }
            />
          </div>
        )}

        {step === "check" && (
          <div className="grid min-h-0 gap-4 overflow-y-auto lg:grid-cols-[3fr_2fr] lg:overflow-hidden">
            <div className="min-h-0 overflow-auto rounded-md border border-slate-200">
              <MailingRowsTable
                onPreview={setPreviewed}
                onSelect={selectRow}
                onSelectReady={selectReady}
                previewed={previewed}
                rows={rows}
                selected={selected}
              />
            </div>
            {previewed === null ? (
              <p className="text-sm text-slate-500">
                No convocation to send in this file.
              </p>
            ) : (
              <ConvocationPreview
                onPreview={setPreviewed}
                previewed={previewed}
                rows={sendableRows}
              />
            )}
          </div>
        )}

        {(isSending || step === "done") && (
          <div className="min-h-0 overflow-y-auto">
            <MailingResults
              isSending={isSending}
              results={results}
              rows={rows}
              stopReason={stopReason}
              total={selected.size}
            />
          </div>
        )}

        <div className="flex justify-end gap-4">
          {(step === "columns" || step === "check") && (
            <button
              className="btn btn-secondary mr-auto"
              disabled={isBusy}
              onClick={() => {
                setError(null)
                setStep(step === "check" ? "columns" : "file")
              }}
              type="button"
            >
              Back
            </button>
          )}
          <button
            className="btn btn-secondary"
            disabled={isSending}
            onClick={onClose}
            type="button"
          >
            {step === "done" ? "Close" : "Cancel"}
          </button>
          {step === "columns" && (
            <button
              className="btn btn-primary"
              disabled={
                isBusy || !mapping || getMissingFields(mapping).length > 0
              }
              onClick={() => void checkRows()}
              type="button"
            >
              {isBusy ? "Checking…" : "Check the rows"}
            </button>
          )}
          {step === "check" && (
            <button
              className="btn btn-primary"
              disabled={isBusy || selected.size === 0}
              onClick={() => void send()}
              type="button"
            >
              Send {selected.size} email(s)
            </button>
          )}
          {step === "done" && sentCount < selected.size && (
            <button
              className="btn btn-primary"
              disabled={isBusy}
              onClick={() => void checkRows()}
              type="button"
            >
              {isBusy ? "Checking…" : "Check the list again"}
            </button>
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
