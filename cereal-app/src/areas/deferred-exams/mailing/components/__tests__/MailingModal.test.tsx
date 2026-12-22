// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as XLSX from "xlsx"

import {
  getSentConvocationsOfDay,
  previewConvocation,
  sendConvocations,
  startMailing,
} from "@/areas/deferred-exams/mailing/actions"
import MailingModal from "@/areas/deferred-exams/mailing/components/MailingModal"

const confirm = vi.hoisted(() => vi.fn())

vi.mock("@/areas/deferred-exams/mailing/actions", () => ({
  getSentConvocationsOfDay: vi.fn(),
  previewConvocation: vi.fn(),
  sendConvocations: vi.fn(),
  startMailing: vi.fn(),
}))
vi.mock("@/components/ui/ConfirmProvider", () => ({
  useConfirm: () => confirm,
}))
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  unstable_isUnrecognizedActionError: () => false,
}))

const HEADERS = [
  "ROOM",
  "EMAIL",
  "FIRSTNAME",
  "LASTNAME",
  "COURSE_CODE",
  "COURSE_NAME",
  "DATE",
  "START",
  "END",
]
const student = (name: string, room: string) => [
  room,
  `${name.toLowerCase()}@epfl.ch`,
  name,
  "Test",
  "MATH-101",
  "Analysis I",
  "06.07.2026",
  "08:15",
  "10:15",
]

function upload(rows: string[][], name = "deferred.xlsx") {
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "Sheet")
  const data = XLSX.write(workbook, { type: "array", bookType: "xlsx" })
  const file = new File([data], name)
  // Not available in every version of jsdom
  file.arrayBuffer = async () => data
  fireEvent.change(document.querySelector('input[type="file"]')!, {
    target: { files: [file] },
  })
}

const select = (label: string) =>
  screen.getByLabelText<HTMLSelectElement>(label)
const checkbox = (rowNumber: number) =>
  screen.getByLabelText<HTMLInputElement>(`Send row ${rowNumber}`)
const button = (name: string | RegExp) =>
  screen.getByRole<HTMLButtonElement>("button", { name })

beforeEach(() => {
  // Not implemented by jsdom
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  vi.resetAllMocks()
  confirm.mockResolvedValue(true)
  vi.mocked(getSentConvocationsOfDay).mockResolvedValue({
    success: true,
    sent: [
      {
        email: "grace@epfl.ch",
        examCode: "MATH-101",
        room: "CE 1 1",
        startTime: "08:15",
        endTime: "10:15",
        sentAt: new Date("2026-07-01T10:00:00Z"),
      },
    ],
  })
  vi.mocked(previewConvocation).mockImplementation(async (values) => ({
    success: true,
    mail: {
      to: values.email,
      cc: "",
      replyTo: "",
      subject: "Convocation",
      body: `Room ${values.room}`,
    },
  }))
  vi.mocked(startMailing).mockResolvedValue({ success: true, mailingId: 5 })
  vi.mocked(sendConvocations).mockImplementation(async (_id, batch) => ({
    success: true,
    results: batch.map(({ rowNumber }) => ({ rowNumber, status: "sent" })),
  }))
  render(<MailingModal dayId={1} examDate="2026-07-06" onClose={vi.fn()} />)
})

afterEach(cleanup)

describe("MailingModal", () => {
  it("refuses a file that is not an xlsx file", async () => {
    upload([HEADERS], "deferred.csv")

    expect((await screen.findByRole("alert")).textContent).toContain(".xlsx")
  })

  it("lists the columns of the file and waits for the missing ones", async () => {
    upload([["Salle", ...HEADERS.slice(1)], student("Ada", "CE 1 3")])
    await screen.findByText("Column of the file")

    expect(select("Student email").value).toBe("1")
    // Not guessed: the file has no ROOM column
    expect(select("Room").value).toBe("")
    expect([...select("Room").options].map(({ text }) => text)).toEqual([
      "Select a column…",
      "Salle",
      ...HEADERS.slice(1),
    ])
    expect(button("Check the rows").disabled).toBe(true)

    fireEvent.change(select("Room"), { target: { value: "0" } })
    expect(screen.getByText("CE 1 3")).toBeTruthy()
    expect(button("Check the rows").disabled).toBe(false)
  })

  it("checks, previews and sends the chosen rows", async () => {
    upload([
      HEADERS,
      student("Ada", "CE 1 3"),
      student("Alan", ""),
      student("Grace", "CE 1 4"),
    ])
    fireEvent.click(await screen.findByText("Check the rows"))
    await screen.findByText("Room CE 1 3") // Preview of the first student

    // Ready, blocked (no room), changed since sent
    expect(checkbox(2).checked).toBe(true)
    expect(checkbox(3).disabled).toBe(true)
    expect(screen.getByText("Room is missing.")).toBeTruthy()
    expect(checkbox(4).checked).toBe(false)
    expect(screen.getByText(/with CE 1 1, 08:15–10:15/)).toBeTruthy()

    // The next student is the next one that can be sent
    fireEvent.click(button("Next student"))
    await screen.findByText("Room CE 1 4")

    fireEvent.click(checkbox(4))
    fireEvent.click(button("Send 2 email(s)"))
    await screen.findByText(/2 of 2 convocation/)

    expect(startMailing).toHaveBeenCalledWith({
      dayId: 1,
      fileName: "deferred.xlsx",
      rowCount: 2,
    })
    const [mailingId, batch] = vi.mocked(sendConvocations).mock.calls[0]
    expect(mailingId).toBe(5)
    expect(batch.map(({ rowNumber, resend }) => [rowNumber, resend])).toEqual([
      [2, false],
      [4, true],
    ])
  })

  it("sends nothing when the admin does not confirm", async () => {
    confirm.mockResolvedValue(false)
    upload([HEADERS, student("Ada", "CE 1 3")])
    fireEvent.click(await screen.findByText("Check the rows"))
    fireEvent.click(await screen.findByText("Send 1 email(s)"))

    await waitFor(() => expect(confirm).toHaveBeenCalled())
    expect(startMailing).not.toHaveBeenCalled()
  })

  it("tells what was not sent and allows to check the list again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {})
    vi.mocked(sendConvocations).mockRejectedValue(new Error("Network"))
    upload([HEADERS, student("Ada", "CE 1 3")])
    fireEvent.click(await screen.findByText("Check the rows"))
    fireEvent.click(await screen.findByText("Send 1 email(s)"))

    await screen.findByText(/The sending was interrupted/)
    fireEvent.click(button("Check the list again"))

    await waitFor(() => expect(checkbox(2).checked).toBe(true))
    expect(getSentConvocationsOfDay).toHaveBeenCalledTimes(2)
  })
})
