import "server-only"
import { execFile } from "child_process"
import { createWriteStream } from "fs"
import { readdir } from "fs/promises"
import path from "path"
import { Readable } from "stream"
import { pipeline } from "stream/promises"
import { promisify } from "util"

import type { ReadableStream as NodeReadableStream } from "stream/web"

const execFileAsync = promisify(execFile)
// The output of unzip lists every entry: a ZIP of hundreds of PDFs goes over the 1 MB default
const UNZIP_MAX_BUFFER = 1024 * 1024 * 20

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

// Writes the uploaded ZIP to a file, without loading it in memory
export async function saveZip(
  body: ReadableStream<Uint8Array>,
  zipPath: string,
) {
  // The request body has the browser stream type, Readable.fromWeb expects the Node one (same object at runtime)
  await pipeline(
    Readable.fromWeb(body as unknown as NodeReadableStream<Uint8Array>),
    createWriteStream(zipPath),
  )
}

// Lists the entries of the ZIP without extracting it (throws if the file is not a valid ZIP)
export async function listZipEntries(zipPath: string): Promise<string[]> {
  const { stdout } = await execFileAsync("unzip", ["-Z", "-1", zipPath], {
    maxBuffer: UNZIP_MAX_BUFFER,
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

// -j: flatten the ZIP folders, -n: never overwrite, -C: case-insensitive patterns (.pdf / .PDF)
export async function extractPdfs(zipPath: string, destDir: string) {
  await execFileAsync(
    "unzip",
    [
      "-q",
      "-j",
      "-n",
      "-C",
      zipPath,
      "*.pdf",
      "-x",
      ...IGNORED_ENTRIES,
      "-d",
      destDir,
    ],
    { maxBuffer: UNZIP_MAX_BUFFER },
  )

  // unzip restores symlinks even with -j: a link named *.pdf would make the chown/chmod change the file it points to
  const extracted = await readdir(destDir, { withFileTypes: true })
  const notAFile = extracted.find((entry) => !entry.isFile())
  if (notAFile)
    throw new Error(
      `The ZIP contains an entry that is not a regular file: ${notAFile.name}`,
    )
}
