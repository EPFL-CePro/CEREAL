import { type MailingValues } from "@/areas/deferred-exams/mailing/types"

// The spaces of the room are encoded: the link would be cut in the email.
// The "==" is not a typo: format of the link given by the CePro.
export function getRoomLink(room: string): string {
  return `https://plan.epfl.ch/?room==${encodeURIComponent(room)}`
}

// Placeholders of the template "deferred_exam_convocation" for a student
export function getConvocationContext(values: MailingValues) {
  return {
    "student.email": values.email,
    "student.firstName": values.firstName,
    "student.lastName": values.lastName,
    examCode: values.examCode,
    examName: values.examName,
    // "2026-07-06" => "06.07.2026"
    examDate: values.examDate.split("-").reverse().join("."),
    startTime: values.startTime,
    endTime: values.endTime,
    room: values.room,
    roomLink: getRoomLink(values.room),
  }
}
