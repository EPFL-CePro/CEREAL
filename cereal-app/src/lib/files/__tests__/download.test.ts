// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { downloadFile } from "@/lib/files/download"

const URL_OF_BLOB = "blob:http://localhost/1234"

describe("downloadFile", () => {
  let click: ReturnType<typeof vi.spyOn>

  beforeEach(() => {
    vi.useFakeTimers()
    // jsdom has no object URLs and does not navigate on a link click
    URL.createObjectURL = vi.fn(() => URL_OF_BLOB)
    URL.revokeObjectURL = vi.fn()
    click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => {})
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it("clicks a link to the Blob with the file name", () => {
    const blob = new Blob(["a,b"], { type: "text/csv" })

    downloadFile(blob, "exams.csv")

    expect(URL.createObjectURL).toHaveBeenCalledWith(blob)
    expect(click).toHaveBeenCalledTimes(1)
    const link = click.mock.contexts[0] as HTMLAnchorElement
    expect(link.href).toBe(URL_OF_BLOB)
    expect(link.download).toBe("exams.csv")
  })

  it("does not add the link to the page", () => {
    downloadFile(new Blob(["x"]), "file.txt")

    expect(document.querySelectorAll("a")).toHaveLength(0)
  })

  it("revokes the URL only after the download has started", () => {
    downloadFile(new Blob(["x"]), "file.txt")

    expect(URL.revokeObjectURL).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1000)
    expect(URL.revokeObjectURL).toHaveBeenCalledWith(URL_OF_BLOB)
  })
})
