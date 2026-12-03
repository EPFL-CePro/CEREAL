import "server-only"
import { execFile } from "child_process"
import path from "path"
import { promisify } from "util"

const execFileAsync = promisify(execFile)

// macOS metadata, never extracted
export const IGNORED_ENTRIES = ["__MACOSX/*", "._*", "*/._*"]

function isUnsafeZipEntry(entry: string) {
  return (
    entry.startsWith("/") ||
    entry.startsWith("\\") ||
    entry.split(/[\\/]+/).some((segment) => segment === "..") ||
    path.isAbsolute(entry)
  )
}

function isArchivedPdf(entry: string) {
  const baseName = path.posix.basename(entry)
  return (
    entry.toLowerCase().endsWith(".pdf") &&
    !entry.startsWith("__MACOSX/") &&
    !baseName.startsWith("._")
  )
}

// Lists the entries of the ZIP without extracting it (throws if the file is not a valid ZIP)
export async function listZipEntries(zipPath: string): Promise<string[]> {
  const { stdout } = await execFileAsync("unzip", ["-Z", "-1", zipPath], {
    maxBuffer: 1024 * 1024 * 20,
  })
  return stdout.split(/\r?\n/).filter(Boolean)
}

// Returns the reason why the ZIP cannot be archived, or null if it can
export function checkZipEntries(
  entries: string[],
  numberCopies: number,
): string | null {
  const unsafeEntry = entries.find(isUnsafeZipEntry)
  if (unsafeEntry) return `Unsafe path in ZIP: ${unsafeEntry}`

  const pdfs = entries.filter(isArchivedPdf)
  if (pdfs.length !== numberCopies) {
    return `The number of copies must be equal to the number of PDFs files inside the ZIP. Specified number of copies : ${numberCopies}, number of PDFs files : ${pdfs.length}`
  }

  // The ZIP is extracted flat: two PDFs with the same name in different folders would overwrite each other
  const seenNames = new Set<string>()
  for (const pdf of pdfs) {
    const name = path.posix.basename(pdf)
    if (seenNames.has(name)) {
      return `Several PDFs are named ${name} inside the ZIP`
    }
    seenNames.add(name)
  }

  return null
}
