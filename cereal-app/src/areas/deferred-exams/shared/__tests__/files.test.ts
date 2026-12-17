// @vitest-environment node
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "fs/promises"
import os from "os"
import path from "path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as XLSX from "xlsx"

const UUID_FILE_NAME =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.[a-z]+$/
const MAX_FILE_SIZE = 10 * 1024 * 1024

let baseDir: string
let certificatesDir: string

function makeFile(
  name: string,
  type: string,
  content: string | Uint8Array<ArrayBuffer> = "certificate content",
) {
  return new File([content], name, { type })
}

// The module reads DEFFERED_EXAMS_DIR when it is loaded, so it is imported
// after the env var is set, and reloaded for every test.
async function loadUploadAbsenceFile() {
  vi.resetModules()
  const { uploadAbsenceFile } =
    await import("@/areas/deferred-exams/shared/server/files")
  return uploadAbsenceFile
}

async function listCertificates() {
  return readdir(certificatesDir).catch(() => [])
}

describe("uploadAbsenceFile", () => {
  beforeEach(async () => {
    baseDir = await mkdtemp(path.join(os.tmpdir(), "cereal-certificates-"))
    certificatesDir = path.join(baseDir, "certificates")
    vi.stubEnv("DEFFERED_EXAMS_DIR", baseDir)
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(baseDir, { recursive: true, force: true })
  })

  describe("valid files", () => {
    it("saves the file content in the certificates folder and returns its name", async () => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      const fileName = await uploadAbsenceFile(
        makeFile("certificat.pdf", "application/pdf", "%PDF-1.7 content"),
      )

      expect(fileName).toMatch(UUID_FILE_NAME)
      expect(fileName.endsWith(".pdf")).toBe(true)
      expect(await listCertificates()).toEqual([fileName])
      expect(
        await readFile(path.join(certificatesDir, fileName), "utf-8"),
      ).toBe("%PDF-1.7 content")
    })

    it("creates the certificates folder when it does not exist", async () => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()
      expect(await listCertificates()).toEqual([])

      await uploadAbsenceFile(makeFile("scan.png", "image/png"))

      expect(await listCertificates()).toHaveLength(1)
    })

    // MIME types as sent by browsers
    it.each([
      ["certificat.pdf", "application/pdf", ".pdf"],
      ["photo.png", "image/png", ".png"],
      ["photo.jpg", "image/jpeg", ".jpg"],
      ["photo.jpeg", "image/jpeg", ".jpeg"],
    ])("accepts %s (%s)", async (name, type, extension) => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      const fileName = await uploadAbsenceFile(makeFile(name, type))

      expect(path.extname(fileName)).toBe(extension)
    })

    it("lowercases the extension", async () => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      const fileName = await uploadAbsenceFile(
        makeFile("SCAN.PDF", "application/pdf"),
      )

      expect(path.extname(fileName)).toBe(".pdf")
    })

    it("accepts a file of exactly the max size", async () => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      await expect(
        uploadAbsenceFile(
          makeFile("big.pdf", "application/pdf", new Uint8Array(MAX_FILE_SIZE)),
        ),
      ).resolves.toMatch(UUID_FILE_NAME)
    })
  })

  describe("same original name (issue: certificates overwriting each other)", () => {
    it("keeps both files when two students upload a file with the same name", async () => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      const first = await uploadAbsenceFile(
        makeFile("certificat.pdf", "application/pdf", "student A"),
      )
      const second = await uploadAbsenceFile(
        makeFile("certificat.pdf", "application/pdf", "student B"),
      )

      expect(first).not.toBe(second)
      expect(await listCertificates()).toHaveLength(2)
      expect(await readFile(path.join(certificatesDir, first), "utf-8")).toBe(
        "student A",
      )
      expect(await readFile(path.join(certificatesDir, second), "utf-8")).toBe(
        "student B",
      )
    })

    it("does not use the original name, so a malicious name cannot escape the folder", async () => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      const fileName = await uploadAbsenceFile(
        makeFile("../../../etc/evil.pdf", "application/pdf"),
      )

      expect(fileName).toMatch(UUID_FILE_NAME)
      expect(await listCertificates()).toEqual([fileName])
      expect(await readdir(baseDir)).toEqual(["certificates"])
    })
  })

  describe("invalid files (nothing is written)", () => {
    it.each([
      ["an empty file", makeFile("empty.pdf", "application/pdf", ""), "empty"],
      [
        "a file over 10MB",
        makeFile(
          "huge.pdf",
          "application/pdf",
          new Uint8Array(MAX_FILE_SIZE + 1),
        ),
        "too large",
      ],
      [
        "a forbidden extension",
        makeFile("virus.exe", "application/x-msdownload"),
        "Invalid file type",
      ],
      [
        "a file without extension",
        makeFile("certificat", "application/pdf"),
        "Invalid file type",
      ],
      [
        "an allowed extension with a wrong MIME type",
        makeFile("page.pdf", "text/html"),
        "Invalid file type",
      ],
      [
        "an allowed MIME type with a wrong extension",
        makeFile("page.html", "application/pdf"),
        "Invalid file type",
      ],
    ])("rejects %s", async (_label, file, message) => {
      const uploadAbsenceFile = await loadUploadAbsenceFile()

      await expect(uploadAbsenceFile(file)).rejects.toThrow(message)
      expect(await listCertificates()).toEqual([])
    })
  })

  describe("configuration", () => {
    it("fails when DEFFERED_EXAMS_DIR is not set", async () => {
      vi.stubEnv("DEFFERED_EXAMS_DIR", "")

      await expect(
        (async () => {
          const uploadAbsenceFile = await loadUploadAbsenceFile()
          return uploadAbsenceFile(makeFile("a.pdf", "application/pdf"))
        })(),
      ).rejects.toThrow("DEFFERED_EXAMS_DIR is not set")
    })
  })
})

describe("getBOFileDecisionsBySciper", () => {
  async function loadModule() {
    vi.resetModules()
    return import("@/areas/deferred-exams/shared/server/files")
  }

  // BO file with the given rows, the first one being the headers
  async function writeBOFile(rows: unknown[][]) {
    await mkdir(path.join(baseDir, "BO"))
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet(rows), "BO")
    await writeFile(
      path.join(baseDir, "BO", "bo.xlsx"),
      XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer,
    )
  }

  beforeEach(async () => {
    baseDir = await mkdtemp(path.join(os.tmpdir(), "cereal-bo-"))
    vi.stubEnv("DEFFERED_EXAMS_DIR", baseDir)
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(baseDir, { recursive: true, force: true })
  })

  it("returns null when no BO file is uploaded", async () => {
    const { getBOFileDecisionsBySciper } = await loadModule()

    expect(await getBOFileDecisionsBySciper()).toBeNull()
  })

  it("groups the decisions of every row by sciper, empty cells as null", async () => {
    await writeBOFile([
      ["SCIPER", "nom étudiant", "Détails décision commission"],
      [111111, "Lovelace", "Tiers temps"],
      [222222, "Turing", null],
      [111111, "Lovelace", "Tiers temps"],
      [null, "Nobody", "Ignored"],
    ])
    const { getBOFileDecisionsBySciper } = await loadModule()

    expect(await getBOFileDecisionsBySciper()).toEqual(
      new Map([
        ["111111", ["Tiers temps", "Tiers temps"]],
        ["222222", [null]],
      ]),
    )
  })

  it("returns no decision when a column is missing", async () => {
    await writeBOFile([["SCIPER"], [111111]])
    const { getBOFileDecisionsBySciper } = await loadModule()

    expect(await getBOFileDecisionsBySciper()).toEqual(new Map())
  })
})

describe("dates and times of the BO file", () => {
  const HEADERS = [
    "SCIPER",
    "Détails décision commission",
    "codification matière (indépendant du plan)",
    "date séance",
    "heure séance",
    "heure fin séance",
  ]

  async function loadModule() {
    vi.resetModules()
    return import("@/areas/deferred-exams/shared/server/files")
  }

  /* BO file with the given rows, the first one being the headers. A cell can
  be given as a SheetJS cell to choose its type and format. */
  async function writeBOFile(
    rows: unknown[][],
    { date1904 = false }: { date1904?: boolean } = {},
  ) {
    const sheet = XLSX.utils.aoa_to_sheet(
      rows.map((row) =>
        row.map((value) =>
          value !== null && typeof value === "object" && "t" in value
            ? null
            : value,
        ),
      ),
    )
    rows.forEach((row, r) =>
      row.forEach((value, c) => {
        if (value !== null && typeof value === "object" && "t" in value) {
          sheet[XLSX.utils.encode_cell({ r, c })] = value as XLSX.CellObject
        }
      }),
    )
    const workbook = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(workbook, sheet, "BO")
    if (date1904) workbook.Workbook = { WBProps: { date1904: true } }

    await mkdir(path.join(baseDir, "BO"))
    await writeFile(
      path.join(baseDir, "BO", "bo.xlsx"),
      XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer,
    )
  }

  const textCell = (v: string): XLSX.CellObject => ({ t: "s", v, z: "@" })
  const dateCell = (v: number): XLSX.CellObject => ({
    t: "n",
    v,
    z: "dd/mm/yyyy",
  })

  beforeEach(async () => {
    baseDir = await mkdtemp(path.join(os.tmpdir(), "cereal-bo-dates-"))
    vi.stubEnv("DEFFERED_EXAMS_DIR", baseDir)
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
    await rm(baseDir, { recursive: true, force: true })
  })

  describe("getBOFileRowsForSciper", () => {
    it("reads a date and times written as texts (issue: exam never shown)", async () => {
      await writeBOFile([
        HEADERS,
        [
          348084,
          "Tiers temps",
          "MATH-101(f)",
          textCell("15/12/2026"),
          textCell("09:15"),
          textCell("12:45"),
        ],
      ])
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("348084")) ?? []

      expect(row["date séance"]).toBe("2026-12-15T00:00:00.000Z")
      expect(row["heure séance"]).toBe("09:15")
      expect(row["heure fin séance"]).toBe("12:45")
    })

    it("reads a real Excel date and real Excel times", async () => {
      await writeBOFile([
        HEADERS,
        [
          111111,
          null,
          "CS-101",
          dateCell(46371),
          { t: "n", v: 9.25 / 24, z: "hh:mm" },
          { t: "n", v: 12.75 / 24, z: "hh:mm" },
        ],
      ])
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("111111")) ?? []

      expect(row["date séance"]).toBe("2026-12-15T00:00:00.000Z")
      expect(row["heure séance"]).toBe("09:15")
      expect(row["heure fin séance"]).toBe("12:45")
    })

    it("reads a date number without date format", async () => {
      await writeBOFile([
        HEADERS,
        [111111, null, "CS-101", 46371, textCell("09:15"), textCell("12:45")],
      ])
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("111111")) ?? []

      expect(row["date séance"]).toBe("2026-12-15T00:00:00.000Z")
    })

    it("reads the dates of a file in the 1904 date system", async () => {
      await writeBOFile(
        [HEADERS, [111111, null, "CS-101", dateCell(46371 - 1462)]],
        { date1904: true },
      )
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("111111")) ?? []

      expect(row["date séance"]).toBe("2026-12-15T00:00:00.000Z")
    })

    it("finds the columns despite spaces and accents written in two characters", async () => {
      await writeBOFile([
        [
          " SCIPER ",
          "codification matière (indépendant du plan)",
          "date séance ",
        ],
        [111111, "CS-101", textCell("15.12.2026")],
      ])
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("111111")) ?? []

      expect(row["date séance"]).toBe("2026-12-15T00:00:00.000Z")
    })

    it("keeps a row whose date cannot be read, without date, and logs it", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
      await writeBOFile([
        HEADERS,
        [
          111111,
          "Tiers temps",
          "CS-101",
          textCell("12/31/2026"),
          textCell("9h15"),
          textCell("midi"),
        ],
      ])
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("111111")) ?? []

      // The row still gives the decision of the commission
      expect(row["Détails décision commission"]).toBe("Tiers temps")
      expect(row["date séance"]).toBeNull()
      expect(row["heure séance"]).toBe("09:15")
      expect(row["heure fin séance"]).toBeNull()
      expect(warn).toHaveBeenCalledTimes(2)
      expect(warn).toHaveBeenCalledWith(
        '[BO file] Unreadable "date séance" on row 2 for sciper 111111: "12/31/2026"',
      )
      expect(warn).toHaveBeenCalledWith(
        '[BO file] Unreadable "heure fin séance" on row 2 for sciper 111111: "midi"',
      )
    })

    it("does not log the empty cells of a row without exam", async () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {})
      await writeBOFile([
        HEADERS,
        [111111, "Tiers temps", null, null, null, ""],
      ])
      const { getBOFileRowsForSciper } = await loadModule()

      const [row] = (await getBOFileRowsForSciper("111111")) ?? []

      expect(row["date séance"]).toBeNull()
      expect(row["heure séance"]).toBeNull()
      expect(row["heure fin séance"]).toBeNull()
      expect(warn).not.toHaveBeenCalled()
    })
  })

  describe("getBOFileOrdinaryExamDates", () => {
    it("reads the dates whatever their type, and skips the unreadable ones", async () => {
      vi.spyOn(console, "warn").mockImplementation(() => {})
      await writeBOFile([
        HEADERS,
        [111111, null, "MATH-101", textCell("15/12/2026")],
        [222222, null, "CS-101", dateCell(46360)],
        [333333, null, "PHYS-101", textCell("bientôt")],
      ])
      const { getBOFileOrdinaryExamDates } = await loadModule()

      expect(await getBOFileOrdinaryExamDates()).toEqual(
        new Map([
          ["MATH-101", "2026-12-15T00:00:00.000Z"],
          ["CS-101", "2026-12-04T00:00:00.000Z"],
        ]),
      )
    })
  })

  describe("getBOFileReadIssues", () => {
    it("returns null when no BO file is uploaded", async () => {
      const { getBOFileReadIssues } = await loadModule()

      expect(await getBOFileReadIssues()).toBeNull()
    })

    it("returns no issue for readable or empty cells", async () => {
      await writeBOFile([
        HEADERS,
        [111111, null, "MATH-101", textCell("15/12/2026"), "09:15", "12:45"],
        [111111, null, "CS-101", dateCell(46371), 0.5, null],
        [222222, "Tiers temps", null, null, null, null],
      ])
      const { getBOFileReadIssues } = await loadModule()

      expect(await getBOFileReadIssues()).toEqual([])
    })

    it("lists the unreadable cells in the order of the file", async () => {
      await writeBOFile([
        HEADERS,
        [111111, null, "MATH-101", textCell("15/12/2026"), "09:15", "12:45"],
        [111111, null, "CS-101", textCell("12/31/2026"), "25:00", "12:45"],
        [222222, null, "PHYS-101", textCell("TBD"), "09:15", "12:45"],
      ])
      const { getBOFileReadIssues } = await loadModule()

      expect(await getBOFileReadIssues()).toEqual([
        {
          kind: "unreadableValue",
          column: "date séance",
          row: 3,
          value: "12/31/2026",
        },
        {
          kind: "unreadableValue",
          column: "heure séance",
          row: 3,
          value: "25:00",
        },
        {
          kind: "unreadableValue",
          column: "date séance",
          row: 4,
          value: "TBD",
        },
      ])
    })

    it("lists the missing date and time columns", async () => {
      await writeBOFile([
        ["SCIPER", "date séance"],
        [111111, null],
      ])
      const { getBOFileReadIssues } = await loadModule()

      expect(await getBOFileReadIssues()).toEqual([
        { kind: "missingColumn", column: "heure séance" },
        { kind: "missingColumn", column: "heure fin séance" },
      ])
    })
  })
})
