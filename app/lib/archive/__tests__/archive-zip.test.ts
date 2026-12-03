import { describe, expect, it } from "vitest"

import { checkZipEntries } from "@/app/lib/archive/archive-zip"

describe("checkZipEntries", () => {
  it("accepts a ZIP with one PDF per copy, ignoring folders, macOS metadata and other files", () => {
    const entries = [
      "copies/",
      "copies/a.pdf",
      "copies/b.PDF",
      "__MACOSX/copies/._a.pdf",
      "copies/._b.pdf",
      "notes.txt",
    ]

    expect(checkZipEntries(entries, 2)).toBeNull()
  })

  it.each([
    "../evil.pdf",
    "copies/../../evil.pdf",
    "/etc/passwd",
    "\\evil.pdf",
  ])("rejects the unsafe path %s, before counting the PDFs", (unsafeEntry) => {
    expect(checkZipEntries(["a.pdf", unsafeEntry], 1)).toBe(
      `Unsafe path in ZIP: ${unsafeEntry}`,
    )
  })

  it("rejects a number of copies different from the number of PDFs", () => {
    expect(checkZipEntries(["a.pdf", "b.pdf"], 3)).toContain(
      "Specified number of copies : 3, number of PDFs files : 2",
    )
  })

  it("rejects two PDFs with the same name in different folders (the ZIP is extracted flat)", () => {
    expect(checkZipEntries(["x/a.pdf", "y/a.pdf"], 2)).toBe(
      "Several PDFs are named a.pdf inside the ZIP",
    )
  })
})
