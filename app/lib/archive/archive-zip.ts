import "server-only"
import path from "path"

// macOS metadata, never extracted
export const IGNORED_ENTRIES = ["__MACOSX/*", "._*", "*/._*"]

export function isUnsafeZipEntry(entry: string) {
  return (
    entry.startsWith("/") ||
    entry.startsWith("\\") ||
    entry.split(/[\\/]+/).some((segment) => segment === "..") ||
    path.isAbsolute(entry)
  )
}

export function isArchivedPdf(entry: string) {
  const baseName = path.posix.basename(entry)
  return (
    entry.toLowerCase().endsWith(".pdf") &&
    !entry.startsWith("__MACOSX/") &&
    !baseName.startsWith("._")
  )
}
