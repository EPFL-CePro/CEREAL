import { type MailAccount } from "@/app/lib/mail/mail-accounts"

export type Placeholder = {
  token: string
  desc: string
}

export type TemplateDefinition = {
  section: string
  name: string
  // SMTP account the email is sent from (see mail-accounts.ts), "default" if omitted
  account?: MailAccount
  placeholders: Placeholder[]
  defaults: {
    subject: string
    body: string
    to: string
    cc: string
    replyTo: string
  }
}

// Shared by the emails sent to the student once the SAC has treated an absence
const ABSENCE_TREATED_PLACEHOLDERS: Placeholder[] = [
  { token: "student.email", desc: "Student who submitted the absence (email)" },
  { token: "dateFrom", desc: "Starting date of the absence" },
  { token: "dateTo", desc: "Ending date of the absence" },
]

export const EMAIL_TEMPLATES = {
  exam_services_confirmation: {
    section: "CEREAL",
    name: "Exam services subscription confirmation",
    placeholders: [
      { token: "course", desc: "Course code" },
      { token: "academicYear", desc: "Academic Year (e.g. 2026-2027)" },
      { token: "teachers", desc: "Teachers list" },
      { token: "contactEmail", desc: "Contact email" },
      { token: "examTypes", desc: "Selected exam types" },
      { token: "service", desc: "Service description" },
      { token: "serviceLevel", desc: "Service level" },
      { token: "examDates", desc: "Exam dates per type (multi-line)" },
      { token: "remark", desc: "Remarks" },
      { token: "registrant.email", desc: "Registrant email (recipient)" },
    ],
    defaults: {
      subject:
        "[CePro] {{course}} - Exam services subscription ({{academicYear}})",
      body: `
Hello,
Your subscription to our exam services has been successfully registered:

- Course: {{course}}
- Teacher(s): {{teachers}}
- Contact: {{contactEmail}}
- Type(s) of exam: {{examTypes}}
- Service: {{service}}
- Level of service: {{serviceLevel}}
- Date of exam:
{{examDates}}
- Remarks: {{remark}}

If you have asked to discuss with us which service to use, we will get back to you shortly.
Your comments will also be taken into account and we will do what is necessary to take them into account and keep you informed if necessary.

You can already browse our documentation, which contain all the information you need to prepare and organise your exam.
https://exadoc.epfl.ch/

Best

CePro
`,
      to: "{{teachers}}",
      cc: "{{contactEmail}}, {{registrant.email}}, cepro-exams@epfl.ch",
      replyTo: "",
    },
  },

  crep_printing_confirmation: {
    section: "CREP",
    name: "Exam printing service subscription confirmation",
    placeholders: [
      {
        token: "attentionPrefix",
        desc: "Subject prefix when attention required (computed)",
      },
      {
        token: "attentionBlock",
        desc: "Warning/error block, empty if none (computed)",
      },
      { token: "course", desc: "Course label" },
      { token: "examDate", desc: "Exam date" },
      { token: "desiredDate", desc: "Desired delivery date" },
      { token: "contact", desc: "Contact (firstname lastname (email))" },
      {
        token: "authorizedPersonsLine",
        desc: "Authorized persons line, empty if none (computed)",
      },
      {
        token: "files",
        desc: "Files to print, one per line, with their print settings",
      },
      {
        token: "remarkLine",
        desc: "Additional remarks line, empty if none (computed)",
      },
      { token: "registrant.email", desc: "Registrant email (recipient)" },
    ],
    defaults: {
      subject:
        "{{attentionPrefix}}CePro - Exam printing service subscription confirmation",
      body: `
Hello,
Your subscription to our exam printing service has been registered:
{{attentionBlock}}

- Course: {{course}}
- Exam date: {{examDate}}
- Desired delivery date: {{desiredDate}}
- Contact: {{contact}}
{{authorizedPersonsLine}}
- Files: {{files}}
{{remarkLine}}`,
      to: "{{registrant.email}}",
      cc: "cepro-exams@epfl.ch",
      replyTo: "",
    },
  },

  exam_ready_to_print: {
    section: "CREP",
    name: "Exam ready to print",
    placeholders: [
      { token: "examCode", desc: "Exam code (used in subject)" },
      { token: "description", desc: "Exam description" },
      {
        token: "examURL",
        desc: "Direct link to the exam in the app (computed)",
      },
    ],
    defaults: {
      subject: "Exam {{examCode}} is ready to be printed",
      body: `
Hello,

The exam {{description}} status has been set to "toPrint" in CREP.

You can see the exam in the app directly by clicking on this link : {{examURL}}

Best,
CePro team
`,
      to: "examen.repro@epfl.ch",
      cc: "",
      replyTo: "",
    },
  },

  exam_ready_to_pickup: {
    section: "CREP",
    name: "Exam ready to pick up",
    placeholders: [
      { token: "examCode", desc: "Exam code (used in subject)" },
      { token: "description", desc: "Exam description" },
      { token: "boxes", desc: "Number of boxes" },
      { token: "contact.email", desc: "Contact email (recipient)" },
      {
        token: "authorizedPersons",
        desc: "Authorized persons emails (CC recipient)",
      },
    ],
    defaults: {
      subject: "Exam {{examCode}} is ready to be picked up",
      body: `
Hello,

The exam {{description}} has been finished printing and is ready to be picked up at the Repro.
Number of boxes : {{boxes}}

Click on this link to find where the Repro is located : https://plan.epfl.ch/?room=%253DBP%200243
Click on this link to see the Repro's opening hours : https://www.epfl.ch/campus/services/repro/fr/contacts/#ancre2

Best,
CePro team
`,
      to: "{{contact.email}}",
      cc: "{{authorizedPersons}}",
      replyTo: "examen.repro@epfl.ch",
    },
  },

  absence_confirmation: {
    section: "CEREAL",
    name: "Deferred exams & absence submission",
    account: "deferred_exams",
    placeholders: [
      {
        token: "registrant.email",
        desc: "User submitting the absence (email)",
      },
      { token: "dateFrom", desc: "Starting date of the absence" },
      { token: "dateTo", desc: "Ending date of the absence" },
      { token: "diff_exams", desc: "List of exams user registers to" },
      { token: "remark", desc: "Remark about the absence" },
    ],
    defaults: {
      subject: "Absence & deferred exams submission",
      body: `
Hello,

A new absence and deferred exams registration has been submitted.

Here is a recap :

- Person : {{registrant.email}}
- Starting absence date as indicated on document : {{dateFrom}}
- Ending absence date as indicated on document : {{dateTo}}
- Registration to following exams : {{diff_exams}}
- Remarks: {{remark}}

This is an automated email !

The Registrar's office will validate the certificate.
If you subscribed to deferred exams, you will receive a notice 3 days before the deferred exam date.
More information available on https://go.epfl.ch/absence-examen-prope

Best

CePro
`,
      to: "{{registrant.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch",
      replyTo: "",
    },
  },

  absence_refused: {
    section: "CEREAL",
    name: "Absence not accepted by the SAC",
    placeholders: ABSENCE_TREATED_PLACEHOLDERS,
    defaults: {
      subject: "Your absence has not been accepted",
      body: `
Hello,

Your absence from {{dateFrom}} to {{dateTo}} has not been accepted by the Registrar's office.
Your registrations to deferred exams linked to this absence, if any, have therefore not been accepted either.

More information available on https://go.epfl.ch/absence-examen-prope

This is an automated email !

Best

CePro
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch",
      replyTo: "",
    },
  },

  absence_accepted_no_deferred_exam: {
    section: "CEREAL",
    name: "Absence accepted (no deferred exam registration)",
    placeholders: ABSENCE_TREATED_PLACEHOLDERS,
    defaults: {
      subject: "Your absence has been accepted",
      body: `
Hello,

Your absence from {{dateFrom}} to {{dateTo}} has been accepted by the Registrar's office.

If you also want to register to deferred exams, you can do it here: https://cereal.epfl.ch/diff-exam-subscribe
Please note that registrations to deferred exams are subject to deadlines. More information available on https://go.epfl.ch/absence-examen-prope

This is an automated email !

Best

CePro
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch",
      replyTo: "",
    },
  },

  absence_accepted_deferred_exams: {
    section: "CEREAL",
    name: "Absence and deferred exams accepted",
    placeholders: [
      ...ABSENCE_TREATED_PLACEHOLDERS,
      {
        token: "accepted_exams",
        desc: "Accepted deferred exams (one per line)",
      },
    ],
    defaults: {
      subject: "Your absence and deferred exams have been accepted",
      body: `
Hello,

Your absence from {{dateFrom}} to {{dateTo}} has been accepted by the Registrar's office.

Your registration to the following deferred exams has been accepted:
{{accepted_exams}}

The official convocations to these exams will follow.

This is an automated email !

Best

CePro
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch",
      replyTo: "",
    },
  },

  absence_accepted_deferred_exams_refused: {
    section: "CEREAL",
    name: "Absence accepted, deferred exams not accepted",
    placeholders: ABSENCE_TREATED_PLACEHOLDERS,
    defaults: {
      subject: "Your absence has been accepted",
      body: `
Hello,

Your absence from {{dateFrom}} to {{dateTo}} has been accepted by the Registrar's office.
However, none of your registrations to deferred exams linked to this absence has been accepted.

More information available on https://go.epfl.ch/absence-examen-prope

This is an automated email !

Best

CePro
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch",
      replyTo: "",
    },
  },

  archiving_confirmation: {
    section: "CEREAL",
    name: "Digital archiving confirmation",
    placeholders: [
      { token: "registrant.email", desc: "User submitting (email)" },
      { token: "courseName", desc: "Course for the archive" },
      { token: "academicYear", desc: "Academic year of the archive" },
      { token: "pdfsNumber", desc: "Number of PDFs files in the archive" },
      {
        token: "papersManagement",
        desc: "Choosen method for exam papers management",
      },
      {
        token: "nasPath",
        desc: "Folder on the NAS where the archive is stored",
      },
    ],
    defaults: {
      subject: "Digital archive of exam",
      body: `
Hello,

Your digital archive has been saved.

- Course : {{courseName}}
- Academic Year : {{academicYear}}
- Number of PDFs : {{pdfsNumber}}
- Papers management method : {{papersManagement}}
- Path on the NAS : {{nasPath}}

You can find the documentation to connect to the archives NAS here : https://exadoc.epfl.ch/docs/archive/procedure

Best

CePro
`,
      to: "{{registrant.email}}",
      cc: "cepro-exams@epfl.ch",
      replyTo: "",
    },
  },

  deferred_exam_teacher_list: {
    section: "CEREAL",
    name: "Deferred exam: registered students sent to the teachers",
    account: "deferred_exams",
    placeholders: [
      { token: "teachers.email", desc: "Teachers of the exam (emails)" },
      { token: "examCode", desc: "Exam code" },
      { token: "examName", desc: "Exam name" },
      { token: "examDate", desc: "Date of the deferred exam" },
      { token: "slot", desc: "Morning or afternoon" },
      {
        token: "students",
        desc: "Number of accepted students (their list is the attached CSV file), or a sentence saying that nobody is registered",
      },
    ],
    defaults: {
      subject: "[CePro] {{examCode}} - Deferred exam on {{examDate}}",
      body: `
Hello,

Here is the final registration status for your deferred exam:

- Exam : {{examCode}} - {{examName}}
- Date : {{examDate}} ({{slot}})

{{students}}

Best

CePro
`,
      to: "{{teachers.email}}",
      cc: "cepro-exams@epfl.ch",
      replyTo: "",
    },
  },
} satisfies Record<string, TemplateDefinition>

// Keys are derived from the registry, so adding or removing a template is a
// single edit to EMAIL_TEMPLATES above (no separate union to keep in sync).
export type EmailTemplateKey = keyof typeof EMAIL_TEMPLATES

export type TemplateContext = Record<string, string | number | null | undefined>

// Replace every {{token}} occurrence with its value from the context.
// Unknown tokens (or null/undefined values) resolve to an empty string.
export function renderString(
  template: string,
  context: TemplateContext,
): string {
  return template.replace(/{{\s*([\w.]+)\s*}}/g, (_match, token: string) => {
    const value = context[token]
    return value === null || value === undefined ? "" : String(value)
  })
}
