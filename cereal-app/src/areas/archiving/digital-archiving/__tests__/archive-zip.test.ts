import { describe, expect, it } from "vitest"

import {
  checkZipEntries,
  symlinksFromZipInfo,
} from "@/areas/archiving/digital-archiving/server/zip"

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
    expect(checkZipEntries(["a.pdf", "b.pdf"], 3)).toBe(
      "Expected 3 PDFs (number of copies), found 2 in the ZIP.",
    )
  })

  it("rejects two PDFs with the same name in different folders (the ZIP is extracted flat)", () => {
    expect(checkZipEntries(["x/a.pdf", "y/a.pdf"], 2)).toBe(
      "Several PDFs are named a.pdf inside the ZIP",
    )
  })
})

describe("symlinksFromZipInfo", () => {
  it("returns the names of the links only", () => {
    const zipInfo = [
      "Archive:  t.zip",
      "Zip file size: 617 bytes, number of entries: 4",
      "drwxrwxr-x  3.0 unx        0 bx stor 20261204.092043 my dir/",
      "-rw-rw-r--  3.0 unx        2 tx stor 20261204.092043 my dir/a b.pdf",
      "lrwxrwxrwx  3.0 unx       11 bx stor 20261204.092043 my dir/link 1.pdf",
      "-rw-a--     2.0 fat        2 tx defN 20261204.092043 windows.pdf",
      "4 files, 15 bytes uncompressed, 15 bytes compressed:  0.0%",
    ].join("\n")

    expect(symlinksFromZipInfo(zipInfo)).toEqual(["my dir/link 1.pdf"])
  })
})
