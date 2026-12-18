"use client"
// TODO - Must not import the feature deferred-exams/sessions: let app/admin/page.tsx render DeferredSessionManager next to the settings
// TODO - Split into one component per tab (services, service levels, exam statuses, email templates, deferred exams)

import React from "react"

import { ArrowUpTrayIcon, DocumentTextIcon } from "@heroicons/react/24/outline"
import { toast } from "sonner"
import * as XLSX from "xlsx"

import {
  type EmailTemplateSettings,
  getAllEmailTemplates,
  resetEmailTemplate,
  updateEmailTemplate,
} from "@/areas/admin/settings/actions"
import BoFileIssues from "@/areas/admin/settings/components/BoFileIssues"
import DeferredSessionManager from "@/areas/deferred-exams/sessions/components/DeferredSessionManager"
import {
  type BOFileReadIssue,
  type XLSXFile,
} from "@/areas/deferred-exams/shared/types/bo-file"
import {
  deleteExamStatus,
  deleteService,
  deleteServiceLevel,
  getAllExamStatus,
  getAllServiceLevels,
  getAllServices,
  insertExamStatus,
  insertService,
  insertServiceLevel,
} from "@/areas/exams/shared/actions"
import {
  type ExamStatus,
  type Service,
  type ServiceLevel,
} from "@/areas/exams/shared/types"
import { useConfirm } from "@/components/ui/ConfirmProvider"
import { startImpersonation } from "@/lib/auth/impersonation"
import { EMAIL_TEMPLATES, type TemplateContent } from "@/lib/mail/templates"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

type Tab =
  "service" | "serviceLevel" | "examStatus" | "emailTemplate" | "defferedExams"
type AddModalType = Exclude<Tab, "emailTemplate" | "defferedExams">

const addModalConfig: Record<
  AddModalType,
  {
    title: string
    helpText: string
    nameLabel: string
    submitLabel: string
  }
> = {
  service: {
    title: "Add service",
    helpText: "Create a new service.",
    nameLabel: "Description",
    submitLabel: "Add service",
  },
  serviceLevel: {
    title: "Add service level",
    helpText: "Create a new service level.",
    nameLabel: "Name",
    submitLabel: "Add service level",
  },
  examStatus: {
    title: "Add exam status",
    helpText: "Create a new exam status.",
    nameLabel: "Name",
    submitLabel: "Add exam status",
  },
}

const emptyTemplateForm: TemplateContent = {
  subject: "",
  body: "",
  to: "",
  cc: "",
  replyTo: "",
}

const templateFieldLabels: {
  key: keyof TemplateContent
  label: string
  multiline?: boolean
}[] = [
  { key: "subject", label: "Subject" },
  { key: "body", label: "Body", multiline: true },
  { key: "to", label: "To" },
  { key: "cc", label: "Cc" },
  { key: "replyTo", label: "Reply-To" },
]

export default function AdminSettings() {
  const confirm = useConfirm()
  const [activeTab, setActiveTab] = React.useState<Tab>("service")
  const [services, setServices] = React.useState<Service[]>([])
  const [serviceLevels, setServiceLevels] = React.useState<ServiceLevel[]>([])
  const [examStatuses, setExamStatuses] = React.useState<ExamStatus[]>([])
  const [addModalType, setAddModalType] = React.useState<AddModalType | null>(
    null,
  )
  const [newCode, setNewCode] = React.useState("")
  const [newName, setNewName] = React.useState("")
  const [newColor, setNewColor] = React.useState("#9a9a9a")
  const [isAdding, setIsAdding] = React.useState(false)
  const [addError, setAddError] = React.useState("")
  const [emailTemplates, setEmailTemplates] = React.useState<
    EmailTemplateSettings[]
  >([])
  const [editingTemplate, setEditingTemplate] =
    React.useState<EmailTemplateSettings | null>(null)
  const [templateForm, setTemplateForm] =
    React.useState<TemplateContent>(emptyTemplateForm)
  const [savingTemplate, setSavingTemplate] = React.useState(false)
  const [templateError, setTemplateError] = React.useState("")
  const fieldRefs = React.useRef<
    Record<string, HTMLInputElement | HTMLTextAreaElement | null>
  >({})
  const activeFieldKey = React.useRef<keyof TemplateContent>("body")
  const [collapsedSections, setCollapsedSections] = React.useState<
    Record<string, boolean>
  >({})
  const [selectedBoFile, setSelectedBoFile] = React.useState<File>()
  const [alreadyExistingBo, setAlreadyExistingBo] =
    React.useState<XLSXFile | null>(null)
  // Dates and times of the BO file that cannot be read, null when unknown
  const [boFileIssues, setBoFileIssues] = React.useState<
    BOFileReadIssue[] | null
  >(null)

  function toggleSection(section: string) {
    setCollapsedSections((prev) => ({ ...prev, [section]: !prev[section] }))
  }

  async function handleResetTemplate(template: EmailTemplateSettings) {
    if (
      await confirm(
        "This will remove your changes to this template: the default text of the app will be used again. Are you sure you want to continue ?",
        { danger: true },
      )
    ) {
      await resetEmailTemplate(template.key)
      setEmailTemplates(await getAllEmailTemplates())
    }
  }

  async function handleDeleteService(service: Service) {
    if (
      await confirm(
        "This will delete this service from the database. Are you sure you want to continue ?",
        { danger: true },
      )
    ) {
      await deleteService(service)

      setServices((currentServices) =>
        currentServices.filter(
          (currentService) => currentService.id !== service.id,
        ),
      )
    }
  }

  async function handleDeleteServiceLevel(serviceLevel: ServiceLevel) {
    if (
      await confirm(
        "This will delete this service level from the database. Are you sure you want to continue ?",
        { danger: true },
      )
    ) {
      await deleteServiceLevel(serviceLevel)

      setServiceLevels((currentServiceLevels) =>
        currentServiceLevels.filter(
          (currentServiceLevel) => currentServiceLevel.id !== serviceLevel.id,
        ),
      )
    }
  }

  async function handleDeleteExamStatus(examStatus: ExamStatus) {
    if (
      await confirm(
        "This will delete this exam status from the database. Are you sure you want to continue ?",
        { danger: true },
      )
    ) {
      await deleteExamStatus(examStatus)

      setExamStatuses((currentExamStatuses) =>
        currentExamStatuses.filter(
          (currentExamStatus) => currentExamStatus.id !== examStatus.id,
        ),
      )
    }
  }

  async function handleBoUpload() {
    if (!selectedBoFile) return

    const isXlsxFile =
      selectedBoFile.name.toLowerCase().endsWith(".xlsx") ||
      selectedBoFile.type ===
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    if (!isXlsxFile) {
      toast.error("Please upload an XLSX file")
      return
    }

    const formData = new FormData()
    formData.append("file", selectedBoFile)
    formData.append("folder_name", "BO")

    const workbook = XLSX.read(await selectedBoFile.arrayBuffer(), {
      type: "array",
      sheetRows: 1,
    })
    const firstSheetName = workbook.SheetNames[0]
    const firstSheet = firstSheetName
      ? workbook.Sheets[firstSheetName]
      : undefined
    const firstColumnHeader = String(firstSheet?.A1?.v ?? "").trim()

    if (firstColumnHeader !== "SCIPER") {
      toast.error("Please upload a valid BO XLSX file.")
      return
    }

    const res = await fetch("/api/cereal/diff-exams/upload-xlsx", {
      method: "POST",
      body: formData,
    })
    if (!res.ok) {
      console.error(await res.text())
      return
    }

    const issues = await refreshExistingBoFile()
    if (issues && issues.length > 0) {
      toast.warning("BO file uploaded with problems", {
        description:
          "Some exam dates or times cannot be read: see the list under the file.",
      })
    }
  }

  const handleBoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files) return

    const newFile = e.target.files[0]

    setSelectedBoFile(newFile)
  }

  async function handleAddItem(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (!addModalType) return

    const code = newCode.trim()
    const name = newName.trim()
    const color = newColor.trim()

    if (!code || !name || (addModalType === "examStatus" && !color)) {
      setAddError("All fields are required.")
      return
    }

    if (addModalType === "examStatus" && !isHexColor(color)) {
      setAddError("Color must be a valid hex value.")
      return
    }

    setIsAdding(true)
    setAddError("")

    try {
      if (addModalType === "service") {
        const id = await insertService({ code, description: name })
        setServices((currentServices) => [
          ...currentServices,
          { id, code, description: name },
        ])
      }

      if (addModalType === "serviceLevel") {
        const id = await insertServiceLevel({ code, name })
        setServiceLevels((currentServiceLevels) => [
          ...currentServiceLevels,
          { id, code, name },
        ])
      }

      if (addModalType === "examStatus") {
        const id = await insertExamStatus({ code, name, color })
        setExamStatuses((currentExamStatuses) => [
          ...currentExamStatuses,
          { id, code, name, color },
        ])
      }

      closeAddModal()
    } catch (error) {
      if (reloadIfOutdatedAction(error)) return
      console.error(error)
      setAddError("Unable to add this item. Please try again.")
    } finally {
      setIsAdding(false)
    }
  }

  function openAddModal(type: AddModalType) {
    setAddModalType(type)
  }

  function closeAddModal() {
    setAddModalType(null)
    setNewCode("")
    setNewName("")
    setNewColor("#9a9a9a")
    setAddError("")
  }

  function openEditTemplate(template: EmailTemplateSettings) {
    setEditingTemplate(template)
    setTemplateForm(template.content)
    activeFieldKey.current = "body"
    setTemplateError("")
  }

  function closeEditTemplate() {
    setEditingTemplate(null)
    setTemplateForm(emptyTemplateForm)
    setTemplateError("")
  }

  function insertPlaceholder(token: string) {
    const key = activeFieldKey.current
    const insert = `{{${token}}}`
    const el = fieldRefs.current[key]

    setTemplateForm((prev) => {
      const current = prev[key]
      if (el && typeof el.selectionStart === "number") {
        const start = el.selectionStart
        const end = el.selectionEnd ?? start
        const next = current.slice(0, start) + insert + current.slice(end)
        requestAnimationFrame(() => {
          el.focus()
          const pos = start + insert.length
          el.setSelectionRange(pos, pos)
        })
        return { ...prev, [key]: next }
      }
      return { ...prev, [key]: current + insert }
    })
  }

  async function handleSaveTemplate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!editingTemplate) return

    setSavingTemplate(true)
    setTemplateError("")

    try {
      await updateEmailTemplate(editingTemplate.key, templateForm)
      setEmailTemplates(await getAllEmailTemplates())
      closeEditTemplate()
    } catch (error) {
      if (reloadIfOutdatedAction(error)) return
      console.error(error)
      setTemplateError("Unable to save this template. Please try again.")
    } finally {
      setSavingTemplate(false)
    }
  }

  // Gives back the problems of the BO file, null when unknown
  async function refreshExistingBoFile(): Promise<BOFileReadIssue[] | null> {
    const res = await fetch(
      "/api/cereal/diff-exams/check-existing-xlsx?folder_name=BO",
      {
        method: "GET",
      },
    )
    if (!res.ok) {
      console.error(await res.text())
      return null
    }
    const responseJson = (await res.json()) as {
      file: XLSXFile | null
      issues: BOFileReadIssue[] | null
    }

    setAlreadyExistingBo(responseJson.file)
    setBoFileIssues(responseJson.issues)
    return responseJson.issues
  }

  React.useEffect(() => {
    ;(async () => {
      const [
        allServices,
        allServiceLevels,
        allExamStatuses,
        allEmailTemplates,
      ] = await Promise.all([
        getAllServices(),
        getAllServiceLevels(),
        getAllExamStatus(),
        getAllEmailTemplates(),
      ])

      setServices(allServices)
      setServiceLevels(allServiceLevels)
      setExamStatuses(allExamStatuses)
      setEmailTemplates(allEmailTemplates)

      await refreshExistingBoFile()
    })()
  }, [])

  return (
    <main className="p-6 max-w-2xl">
      <div className="mb-6 flex items-center gap-2 rounded-lg border border-slate-200 p-3">
        <span className="mr-auto text-sm font-medium text-slate-900">
          Impersonate a user type
        </span>
        <button
          className="btn btn-primary"
          onClick={() => startImpersonation("sac")}
          type="button"
        >
          SAC
        </button>
        <button
          className="btn btn-primary"
          onClick={() => startImpersonation("sae")}
          type="button"
        >
          SAE
        </button>
        <button
          className="btn btn-primary"
          onClick={() => startImpersonation("crep")}
          type="button"
        >
          CREP (Repro)
        </button>
        <button
          className="btn btn-primary"
          onClick={() => startImpersonation("none")}
          type="button"
        >
          No rights
        </button>
      </div>
      <div className="mb-6 flex gap-2 border-b border-slate-200">
        <TabButton
          active={activeTab === "service"}
          onClick={() => setActiveTab("service")}
        >
          Service
        </TabButton>
        <TabButton
          active={activeTab === "serviceLevel"}
          onClick={() => setActiveTab("serviceLevel")}
        >
          Service level
        </TabButton>
        <TabButton
          active={activeTab === "examStatus"}
          onClick={() => setActiveTab("examStatus")}
        >
          Exam status
        </TabButton>
        <TabButton
          active={activeTab === "emailTemplate"}
          onClick={() => setActiveTab("emailTemplate")}
        >
          Emails
        </TabButton>
        <TabButton
          active={activeTab === "defferedExams"}
          onClick={() => setActiveTab("defferedExams")}
        >
          Diff exams & Abs
        </TabButton>
      </div>

      {activeTab === "service" && (
        <div className="grid gap-2">
          {services.map((service) => (
            <div
              className="flex justify-between items-center rounded-lg border border-slate-200 p-3"
              key={service.id}
            >
              <span>
                <strong>{service.code}</strong> - {service.description}
              </span>
              <button
                className="bg-danger-500 p-2 rounded-xl text-white ml-0 hover:cursor-pointer hover:bg-danger-600 transition ease-in-out text-xs"
                onClick={() => handleDeleteService(service)}
              >
                X
              </button>
            </div>
          ))}
          <button
            className="bg-green-500 text-white font-semibold w-6 rounded-lg hover:cursor-pointer hover:bg-green-600 transition ease-in-out"
            onClick={() => openAddModal("service")}
            type="button"
          >
            +
          </button>
        </div>
      )}

      {addModalType && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4"
          role="presentation"
        >
          <form
            aria-labelledby="add-item-title"
            className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl"
            onSubmit={handleAddItem}
            role="dialog"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2
                  className="text-lg font-semibold text-slate-950"
                  id="add-item-title"
                >
                  {addModalConfig[addModalType].title}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {addModalConfig[addModalType].helpText}
                </p>
              </div>
              <button
                aria-label="Close"
                className="rounded-md px-2 py-1 text-xl leading-none text-slate-400 hover:cursor-pointer hover:bg-slate-100 hover:text-slate-700"
                onClick={closeAddModal}
                type="button"
              >
                x
              </button>
            </div>

            <div className="grid gap-4">
              <label className="grid gap-1 text-sm font-medium text-slate-700">
                Code
                <input
                  className="rounded-md border border-slate-300 px-3 py-2 text-sm font-normal text-slate-950 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                  onChange={(event) => setNewCode(event.target.value)}
                  value={newCode}
                />
              </label>

              <label className="grid gap-1 text-sm font-medium text-slate-700">
                {addModalConfig[addModalType].nameLabel}
                <textarea
                  className="min-h-24 rounded-md border border-slate-300 px-3 py-2 text-sm font-normal text-slate-950 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                  onChange={(event) => setNewName(event.target.value)}
                  value={newName}
                />
              </label>

              {addModalType === "examStatus" && (
                <label className="grid gap-1 text-sm font-medium text-slate-700">
                  Color
                  <div className="flex gap-2">
                    <input
                      className="h-10 w-12 rounded-md border border-slate-300 bg-white p-1 hover:cursor-pointer"
                      onChange={(event) => setNewColor(event.target.value)}
                      type="color"
                      value={isHexColor(newColor) ? newColor : "#000000"}
                    />
                    <input
                      className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm font-normal text-slate-950 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                      onChange={(event) => setNewColor(event.target.value)}
                      value={newColor}
                    />
                  </div>
                </label>
              )}
            </div>

            {addError && (
              <p className="mt-4 rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700">
                {addError}
              </p>
            )}

            <div className="mt-6 flex justify-end gap-2">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:cursor-pointer hover:bg-slate-50"
                onClick={closeAddModal}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:cursor-pointer hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-primary-300"
                disabled={isAdding}
                type="submit"
              >
                {isAdding
                  ? "Adding..."
                  : addModalConfig[addModalType].submitLabel}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "serviceLevel" && (
        <div className="grid gap-2">
          {serviceLevels.map((serviceLevel) => (
            <div
              className="flex justify-between items-center rounded-lg border border-slate-200 p-3"
              key={serviceLevel.id}
            >
              <span>
                <strong>{serviceLevel.code}</strong> - {serviceLevel.name}
              </span>
              <button
                className="bg-danger-500 p-2 rounded-xl text-white ml-0 hover:cursor-pointer hover:bg-danger-600 transition ease-in-out text-xs"
                onClick={() => handleDeleteServiceLevel(serviceLevel)}
              >
                X
              </button>
            </div>
          ))}
          <button
            className="bg-green-500 text-white font-semibold w-6 rounded-lg hover:cursor-pointer hover:bg-green-600 transition ease-in-out"
            onClick={() => openAddModal("serviceLevel")}
            type="button"
          >
            +
          </button>
        </div>
      )}

      {activeTab === "examStatus" && (
        <div className="grid gap-2">
          {examStatuses.map((status) => (
            <div
              className="flex justify-between items-center rounded-lg border border-slate-200 p-3"
              key={status.id}
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex h-3 w-3 rounded-full border border-slate-200"
                  style={{ backgroundColor: status.color }}
                />
                <span>
                  <strong>{status.code}</strong> - {status.name}
                </span>
              </div>
              <button
                className="bg-danger-500 p-2 rounded-xl text-white ml-0 hover:cursor-pointer hover:bg-danger-600 transition ease-in-out text-xs"
                onClick={() => handleDeleteExamStatus(status)}
              >
                X
              </button>
            </div>
          ))}
          <button
            className="bg-green-500 text-white font-semibold w-6 rounded-lg hover:cursor-pointer hover:bg-green-600 transition ease-in-out"
            onClick={() => openAddModal("examStatus")}
            type="button"
          >
            +
          </button>
        </div>
      )}

      {activeTab === "emailTemplate" && (
        <div className="grid gap-6">
          {groupTemplatesBySection(emailTemplates).map(
            ([section, templates]) => {
              const collapsed = collapsedSections[section]
              return (
                <div className="grid gap-2" key={section}>
                  <button
                    aria-expanded={!collapsed}
                    className="flex items-center gap-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 hover:cursor-pointer hover:text-slate-900"
                    onClick={() => toggleSection(section)}
                    type="button"
                  >
                    <span
                      className={`inline-block transition-transform ${collapsed ? "" : "rotate-90"}`}
                    >
                      ›
                    </span>
                    {section}
                    <span className="font-normal normal-case text-slate-400">
                      ({templates.length})
                    </span>
                  </button>
                  {!collapsed &&
                    templates.map((template) => (
                      <div
                        className="flex justify-between items-center rounded-lg border border-slate-200 p-3"
                        key={template.key}
                      >
                        <div className="flex flex-col">
                          <span className="font-medium text-slate-900">
                            {template.name}
                            {template.isCustomized && (
                              <span
                                className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-normal text-amber-800"
                                title='Differs from the default text. Use "Reset to default" to go back to it.'
                              >
                                Customized
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-slate-500">
                            To: {template.content.to || "—"}
                          </span>
                        </div>
                        <div className="flex items-center gap-2">
                          {template.isCustomized && (
                            <button
                              className="rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:cursor-pointer hover:bg-slate-50 transition ease-in-out"
                              onClick={() => handleResetTemplate(template)}
                              type="button"
                            >
                              Reset to default
                            </button>
                          )}
                          <button
                            className="rounded-md bg-primary-600 px-3 py-1.5 text-xs font-medium text-white hover:cursor-pointer hover:bg-primary-700 transition ease-in-out"
                            onClick={() => openEditTemplate(template)}
                            type="button"
                          >
                            Edit
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )
            },
          )}
        </div>
      )}

      {editingTemplate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4"
          role="presentation"
        >
          <form
            aria-labelledby="edit-template-title"
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-lg bg-white shadow-xl"
            onSubmit={handleSaveTemplate}
            role="dialog"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 p-6">
              <div>
                <h2
                  className="text-lg font-semibold text-slate-950"
                  id="edit-template-title"
                >
                  {editingTemplate.name}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Customize the content and recipients of this email.
                </p>
              </div>
              <button
                aria-label="Close"
                className="rounded-md px-2 py-1 text-xl leading-none text-slate-400 hover:cursor-pointer hover:bg-slate-100 hover:text-slate-700"
                onClick={closeEditTemplate}
                type="button"
              >
                x
              </button>
            </div>

            <div className="grid gap-4 overflow-y-auto p-6">
              {templateFieldLabels.map((field) => {
                const defaultValue =
                  EMAIL_TEMPLATES[editingTemplate.key].defaults[field.key]
                // Compared with the form: follows what the admin types
                const isFieldCustomized =
                  templateForm[field.key] !== defaultValue

                return (
                  <div className="grid gap-1" key={field.key}>
                    <label className="grid gap-1 text-sm font-medium text-slate-700">
                      <span>
                        {field.label}
                        {isFieldCustomized && (
                          <span className="ml-2 rounded bg-amber-100 px-1.5 py-0.5 text-xs font-normal text-amber-800">
                            Customized
                          </span>
                        )}
                      </span>
                      {field.multiline ? (
                        <textarea
                          className="min-h-64 rounded-md border border-slate-300 px-3 py-2 font-mono text-xs font-normal text-slate-950 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                          onChange={(event) =>
                            setTemplateForm((prev) => ({
                              ...prev,
                              [field.key]: event.target.value,
                            }))
                          }
                          onFocus={() => {
                            activeFieldKey.current = field.key
                          }}
                          ref={(el) => {
                            fieldRefs.current[field.key] = el
                          }}
                          value={templateForm[field.key]}
                        />
                      ) : (
                        <input
                          className="rounded-md border border-slate-300 px-3 py-2 text-sm font-normal text-slate-950 outline-none focus:border-primary-600 focus:ring-2 focus:ring-primary-100"
                          onChange={(event) =>
                            setTemplateForm((prev) => ({
                              ...prev,
                              [field.key]: event.target.value,
                            }))
                          }
                          onFocus={() => {
                            activeFieldKey.current = field.key
                          }}
                          ref={(el) => {
                            fieldRefs.current[field.key] = el
                          }}
                          value={templateForm[field.key]}
                        />
                      )}
                    </label>
                    {isFieldCustomized && (
                      <details className="text-xs text-slate-600">
                        <summary className="w-fit hover:cursor-pointer hover:text-primary-600">
                          Show default
                        </summary>
                        <pre className="mt-1 whitespace-pre-wrap rounded-md bg-slate-50 p-2 font-mono text-slate-700">
                          {defaultValue || "(empty)"}
                        </pre>
                        <button
                          className="mt-1 rounded-md border border-slate-300 px-2 py-1 font-medium text-slate-700 hover:cursor-pointer hover:bg-slate-50 transition ease-in-out"
                          onClick={() =>
                            setTemplateForm((prev) => ({
                              ...prev,
                              [field.key]: defaultValue,
                            }))
                          }
                          type="button"
                        >
                          Use default
                        </button>
                      </details>
                    )}
                  </div>
                )
              })}

              <div className="rounded-md bg-slate-50 p-3">
                <p className="mb-2 text-xs font-semibold text-slate-700">
                  Available placeholders (click to insert in the focused field)
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {EMAIL_TEMPLATES[editingTemplate.key].placeholders.map(
                    (placeholder) => (
                      <button
                        className="rounded border border-slate-300 bg-white px-2 py-1 font-mono text-xs text-slate-700 hover:cursor-pointer hover:border-primary-500 hover:text-primary-600"
                        key={placeholder.token}
                        onClick={() => insertPlaceholder(placeholder.token)}
                        title={placeholder.desc}
                        type="button"
                      >
                        {`{{${placeholder.token}}}`}
                      </button>
                    ),
                  )}
                </div>
              </div>
            </div>

            {templateError && (
              <p className="mx-6 rounded-md bg-danger-50 px-3 py-2 text-sm text-danger-700">
                {templateError}
              </p>
            )}

            <div className="flex justify-end gap-2 border-t border-slate-200 p-6">
              <button
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:cursor-pointer hover:bg-slate-50"
                onClick={closeEditTemplate}
                type="button"
              >
                Cancel
              </button>
              <button
                className="rounded-md bg-primary-600 px-4 py-2 text-sm font-medium text-white hover:cursor-pointer hover:bg-primary-700 disabled:cursor-not-allowed disabled:bg-primary-300"
                disabled={savingTemplate}
                type="submit"
              >
                {savingTemplate ? "Saving..." : "Save template"}
              </button>
            </div>
          </form>
        </div>
      )}

      {activeTab === "defferedExams" && (
        <div className="flex flex-col gap-24">
          <div>
            <h2 className="text-2xl font-bold mb-3">BO file</h2>
            <div className="mb-4">
              {alreadyExistingBo ? (
                <div className="rounded-lg border border-slate-200 bg-white">
                  <div className="flex items-center gap-2 px-4 py-3">
                    <DocumentTextIcon className="h-5 w-5 shrink-0 text-slate-400" />
                    <span className="truncate font-semibold text-slate-950">
                      {alreadyExistingBo.name}
                    </span>
                    <span className="ml-auto shrink-0 text-sm text-slate-500">
                      {formatFileSize(alreadyExistingBo.size)}
                    </span>
                  </div>
                  <dl className="grid grid-cols-[max-content_1fr] gap-x-4 gap-y-1 border-t border-slate-200 px-4 py-3 text-sm">
                    <dt className="text-slate-500">Last edited</dt>
                    <dd className="text-slate-900">
                      {formatDateTime(alreadyExistingBo.lastModified)}
                    </dd>
                    <dt className="text-slate-500">First sheet</dt>
                    <dd className="text-slate-900">
                      {alreadyExistingBo.firstSheetName || "Unknown"}
                    </dd>
                    <dt className="text-slate-500">Rows</dt>
                    <dd className="text-slate-900">
                      {alreadyExistingBo.rowCount.toLocaleString()}
                    </dd>
                  </dl>
                  {boFileIssues && boFileIssues.length > 0 && (
                    <div className="border-t border-slate-200 p-3">
                      <BoFileIssues issues={boFileIssues} />
                    </div>
                  )}
                </div>
              ) : (
                <p className="rounded-md border border-dashed border-slate-300 px-3 py-4 text-center text-sm text-slate-500">
                  No BO file uploaded yet.
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <label className="flex min-w-0 flex-1 items-center gap-2 rounded-md border border-slate-300 px-3 py-1.5 text-sm hover:cursor-pointer hover:bg-slate-50">
                <ArrowUpTrayIcon className="h-4 w-4 shrink-0 text-slate-400" />
                <span
                  className={`truncate ${selectedBoFile ? "text-slate-900" : "text-slate-500"}`}
                >
                  {selectedBoFile?.name ?? "Choose an XLSX file…"}
                </span>
                <input
                  type="file"
                  accept=".xlsx"
                  onChange={handleBoFileChange}
                  className="hidden"
                />
              </label>
              <button
                className="btn btn-primary disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!selectedBoFile}
                onClick={() => handleBoUpload()}
              >
                Upload BO file
              </button>
            </div>
            {alreadyExistingBo && (
              <p className="mt-2 text-xs text-slate-500">
                Uploading a new file will completely replace the current one.
              </p>
            )}
          </div>
          <div>
            <h2 className="text-2xl font-bold mb-3">
              Manage deferred exams sessions
            </h2>
            <DeferredSessionManager />
          </div>
        </div>
      )}
    </main>
  )
}

function isHexColor(value: string) {
  return /^#[0-9a-fA-F]{6}$/.test(value)
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value))
}

// Group templates by their section, preserving first-appearance order.
function groupTemplatesBySection(
  templates: EmailTemplateSettings[],
): [string, EmailTemplateSettings[]][] {
  const groups = new Map<string, EmailTemplateSettings[]>()
  for (const template of templates) {
    const section = template.section
    const existing = groups.get(section)
    if (existing) {
      existing.push(template)
    } else {
      groups.set(section, [template])
    }
  }
  return Array.from(groups.entries())
}

function TabButton({
  active,
  children,
  onClick,
}: {
  active: boolean
  children: React.ReactNode
  onClick: () => void
}) {
  return (
    <button
      className={`border-b-2 px-4 py-2 text-sm font-medium hover:cursor-pointer ${
        active
          ? "border-primary-600 text-primary-600"
          : "border-transparent text-slate-500 hover:text-slate-900"
      }`}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  )
}
