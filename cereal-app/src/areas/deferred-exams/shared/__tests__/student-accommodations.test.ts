// @vitest-environment node
import { mkdir, mkdtemp, rm, writeFile } from "fs/promises"
import os from "os"
import path from "path"

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import * as XLSX from "xlsx"

const DECISION = "Tiers temps supplémentaire pour les examens écrits."
const OTHER_DECISION = "Placer l'étudiant dans un endroit calme de la salle."
const TABLET_DECISION = "Tablette : utilisation d'une tablette."
const EXPIRED_TABLET_DECISION =
  "Tablette : utilisation d'une tablette. Valable jusqu'au 1er janvier 2020."

let baseDir: string

// BO file with the given (sciper, decision) rows
async function writeBOFile(rows: [number, string | null][]) {
  const sheet = XLSX.utils.aoa_to_sheet([
    ["SCIPER", "Détails décision commission"],
    ...rows,
  ])
  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, sheet, "BO")
  await writeFile(
    path.join(baseDir, "BO", "bo.xlsx"),
    XLSX.write(workbook, { type: "buffer", bookType: "xlsx" }) as Buffer,
  )
}

// The files boModule reads DEFFERED_EXAMS_DIR when it is loaded
async function loadModule() {
  vi.resetModules()
  return import("@/areas/deferred-exams/shared/server/student-accommodations")
}

describe("student accommodations from the BO file", () => {
  beforeEach(async () => {
    baseDir = await mkdtemp(path.join(os.tmpdir(), "cereal-bo-"))
    vi.stubEnv("DEFFERED_EXAMS_DIR", baseDir)
  })

  afterEach(async () => {
    vi.unstubAllEnvs()
    await rm(baseDir, { recursive: true, force: true })
  })

  it("returns null when no BO file is uploaded", async () => {
    const boModule = await loadModule()

    expect(await boModule.getCommissionDecisionsForSciper(111111)).toBeNull()
    expect(await boModule.getStudentAccommodationsAnalysis(111111)).toBeNull()
    expect(await boModule.hasTabletRightAtRegistration(111111)).toBe(false)
  })

  describe("with a BO file", () => {
    beforeEach(async () => {
      await mkdir(path.join(baseDir, "BO"))
      await writeBOFile([
        [111111, DECISION],
        [111111, DECISION],
        [111111, null],
        [222222, DECISION],
        [222222, OTHER_DECISION],
        [333333, null],
        [444444, TABLET_DECISION],
        [555555, EXPIRED_TABLET_DECISION],
      ])
    })

    it("reads the decisions of the student only, each one once", async () => {
      const boModule = await loadModule()

      expect(await boModule.getCommissionDecisionsForSciper(111111)).toEqual([
        DECISION,
      ])
      expect(await boModule.getCommissionDecisionsForSciper(222222)).toEqual([
        DECISION,
        OTHER_DECISION,
      ])
      expect(await boModule.getCommissionDecisionsForSciper(999999)).toEqual([])
    })

    it("analyzes the decisions of the student", async () => {
      const boModule = await loadModule()

      expect(await boModule.getStudentAccommodationsAnalysis(111111)).toEqual({
        status: "known",
        accommodations: {
          extraTimePercent: 33.33,
          breaksCapPercent: null,
          tablet: false,
          validUntil: null,
        },
      })
      expect(await boModule.getStudentAccommodationsAnalysis(222222)).toEqual({
        status: "unknown",
      })
      expect(await boModule.getStudentAccommodationsAnalysis(333333)).toEqual({
        status: "known",
        accommodations: {
          extraTimePercent: null,
          breaksCapPercent: null,
          tablet: false,
          validUntil: null,
        },
      })
    })

    it("gives the tablet right only when it is known and still valid", async () => {
      const boModule = await loadModule()

      expect(await boModule.hasTabletRightAtRegistration(444444)).toBe(true)
      expect(await boModule.hasTabletRightAtRegistration(555555)).toBe(false)
      expect(await boModule.hasTabletRightAtRegistration(111111)).toBe(false)
      expect(await boModule.hasTabletRightAtRegistration(222222)).toBe(false)
    })
  })
})
