// TODO - Normalize the contact parsing: other files parse their own contact the same way
// (features/crep/server/exam-files.ts getExamContact, features/crep/components/calendar/ExamSearch.tsx,
// features/crep/components/exams/ExamsManageFilesTable.tsx, features/crep/components/calendar/CrepCalendar.tsx,
// app/crep/exams/[examId]/page.tsx), and the "firstname lastname (email)" format is built inline
// in features/crep/mail.ts and features/crep/components/calendar/CrepExamModal.tsx.

// TODO - Check if wanted: a contact stored as a sciper made only of digits ("123456") is valid
// JSON (a number), so parseContact returns null instead of { sciper } and formatContact shows "Not set".

export type ExamContact = {
  firstname?: string | null
  lastname?: string | null
  email?: string | null
  sciper?: string | null
}

export type ExamContactValue = string | ExamContact | null | undefined

// A string that is not JSON is taken as a sciper
export function parseContact(contact: ExamContactValue): ExamContact | null {
  if (!contact) return null
  if (typeof contact === "object") return contact

  try {
    const parsed = JSON.parse(contact) as ExamContact
    return parsed && typeof parsed === "object" ? parsed : null
  } catch {
    return { sciper: contact }
  }
}

export function formatContact(contact: ExamContactValue): string {
  const parsedContact = parseContact(contact)
  if (!parsedContact) return "Not set"

  const fullName = [parsedContact.firstname, parsedContact.lastname]
    .filter(Boolean)
    .join(" ")
    .trim()
  const email = parsedContact.email?.trim()
  const sciper = parsedContact.sciper?.trim()

  if (fullName && email) return `${fullName} (${email})`
  if (fullName) return fullName
  if (email) return email
  if (sciper) return sciper

  return "Not set"
}

export function getContactSearchText(contact: ExamContactValue): string {
  const parsedContact = parseContact(contact)
  if (!parsedContact) return ""

  return [
    parsedContact.firstname,
    parsedContact.lastname,
    parsedContact.email,
    parsedContact.sciper,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase()
}
