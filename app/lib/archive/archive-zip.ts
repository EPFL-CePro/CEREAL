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
// Big ZIPs list more than the 1 MB default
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

// Streams the upload to disk
export async function saveZip(
  body: ReadableStream<Uint8Array>,
  zipPath: string,
) {
  // Browser and Node stream types differ, same object at runtime
  await pipeline(
    Readable.fromWeb(body as unknown as NodeReadableStream<Uint8Array>),
    createWriteStream(zipPath),
  )
}

// Throws if the file is not a valid ZIP
export async function listZipEntries(zipPath: string): Promise<string[]> {
  const { stdout } = await execFileAsync("unzip", ["-Z", "-1", zipPath], {
    maxBuffer: UNZIP_MAX_BUFFER,
  })
  return stdout.split(/\r?\n/).filter(Boolean)
}

// Returns the error message, or null if the ZIP is valid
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

  // Extracted flat: same names would overwrite each other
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

// -j: flat, -n: never overwrite, -C: case-insensitive *.pdf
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

  // Rejects symlinks: chown/chmod would follow them
  const extracted = await readdir(destDir, { withFileTypes: true })
  const notAFile = extracted.find((entry) => !entry.isFile())
  if (notAFile)
    throw new Error(
      `The ZIP contains an entry that is not a regular file: ${notAFile.name}`,
    )
}
