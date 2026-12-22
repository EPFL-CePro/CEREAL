import { type email_template } from "@/generated/prisma/client"

import { type MailAccount } from "./accounts"

export type Placeholder = {
  token: string
  desc: string
}

// Module of the app that sends the email
export type TemplateSection = "CEREAL" | "CREP"

export type TemplateContent = {
  subject: string
  body: string
  to: string
  cc: string
  replyTo: string
}

export type TemplateDefinition = {
  section: TemplateSection
  name: string
  // SMTP account the email is sent from (see accounts.ts), "default" if omitted
  account?: MailAccount
  placeholders: Placeholder[]
  defaults: TemplateContent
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

The exam {{description}} has been printed and is ready to be picked up at the Repro.
Number of boxes : {{boxes}}

We recommend you check them as soon as possible, so that any potential printing issues can be spotted and fixed well before the exam.
You will find the main checking guidelines here: https://exadoc.epfl.ch/docs/printing/getting-your-exam-copies-at-the-reprography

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
      cc: "annonce-absence-examen@groupes.epfl.ch, ged-etu@epfl.ch, sac-examen@epfl.ch",
      replyTo: "services.etudiants@epfl.ch",
    },
  },

  absence_refused: {
    section: "CEREAL",
    name: "Absence not accepted by the SAC",
    placeholders: ABSENCE_TREATED_PLACEHOLDERS,
    defaults: {
      subject:
        "Justificatif d'absence non accepté / Absence justification not accepted",
      body: `
Veuillez noter qu’il s’agit d’un message automatique/ Please note that this is an automated message.

---English below---

Bonjour,

Nous vous informons que votre absence déclarée du {{dateFrom}} au {{dateTo}} n’a pas été acceptée par le Service académique.

Par conséquent, les éventuelles inscriptions aux examens différés liées à cette absence n’ont pas non plus été acceptées.

Pour plus d’informations, veuillez consulter la page suivante : https://go.epfl.ch/absence-examen-prope

Pour toute question concernant votre situation ou la procédure relative aux examens différés, n’hésitez pas à contacter le Guichet de services aux étudiants à l’adresse services.etudiants@epfl.ch.

Meilleures salutations,

EPFL
CePro/SAC-Etudes

////////////////////

Hello,

We would like to inform you that your absence reported from {{dateFrom}} to {{dateTo}} has not been accepted by the Registrar's Office.

Consequently, any registration for deferred exam linked to this absence, if applicable, has also not been accepted.

More information is available at: https://go.epfl.ch/absence-examen-prope

For any questions regarding your situation or the deferred examination procedure, please do not hesitate to contact the Student Services Desk at services.etudiants@epfl.ch.

Best regards,

EPFL
CePro/SAC-Etudes
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch, ged-etu@epfl.ch",
      replyTo: "services.etudiants@epfl.ch",
    },
  },

  absence_accepted_no_deferred_exam: {
    section: "CEREAL",
    name: "Absence accepted (no deferred exam registration)",
    placeholders: ABSENCE_TREATED_PLACEHOLDERS,
    defaults: {
      subject:
        "Justification d’absence accepté sans inscription aux examens différés / Justified absence accepted without registration for deferred Exam",
      body: `
Veuillez noter qu’il s’agit d’un message automatique/ Please note that this is an automated message.

---English below---

Bonjour,

Nous vous informons que votre absence déclarée du {{dateFrom}} au {{dateTo}} a été acceptée par le Service académique.

Si vous souhaitez vous inscrire à un ou plusieurs examens différés en lien avec cette absence, vous pouvez effectuer votre inscription à l’adresse suivante :
https://cereal.epfl.ch/diff-exam-subscribe

Veuillez noter que les inscriptions aux examens différés sont soumises à des délais spécifiques. Toute inscription effectuée après le délai applicable ne pourra pas être prise en compte.

Vous trouverez de plus amples informations sur la procédure à l’adresse suivante : https://go.epfl.ch/absence-examen-prope

Pour toute question concernant votre situation ou la procédure relative aux examens différés, n’hésitez pas à contacter le Guichet de services aux étudiants à l’adresse services.etudiants@epfl.ch.

Meilleures salutations,

EPFL
CePro/SAC-Etudes

////////////////////

Hello,

We would like to inform you that your absence reported from {{dateFrom}} to {{dateTo}} has been accepted by the Registrar's Office.

If you wish to register for one or more deferred examinations related to this absence, you may submit your registration via the following link:
https://cereal.epfl.ch/diff-exam-subscribe

Please note that registrations for deferred examinations are subject to specific deadlines. Registrations submitted after the applicable deadline cannot be accepted.

More information is available at: https://go.epfl.ch/absence-examen-prope

For any questions regarding your situation or the deferred examination procedure, please do not hesitate to contact the Student Services Desk at services.etudiants@epfl.ch.

Best regards,

EPFL
CePro/SAC-Etudes
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch, ged-etu@epfl.ch",
      replyTo: "services.etudiants@epfl.ch",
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
      subject:
        "Inscription aux examens différés acceptée / Deferred Exam Registration Accepted",
      body: `
Veuillez noter qu’il s’agit d’un message automatique/ Please note that this is an automated message.

---English below---

Bonjour,

Nous vous informons que votre absence déclarée du {{dateFrom}} au {{dateTo}} a été acceptée par le Service académique.

Votre inscription aux examens différés suivants a également été acceptée :
{{accepted_exams}}

Les convocations officielles à ces examens vous seront transmises ultérieurement.

Nous vous rappelons que l’inscription à un examen différé est ferme et définitive. Comme précisé sur la page: https://go.epfl.ch/absence-examen-prope, toute absence à un examen différé entraîne l’attribution de la mention « NA » (non acquis). 

Si vous êtes dans l’impossibilité de vous présenter à un ou plusieurs examens différés pour des raisons de santé, nous vous invitons à transmettre un nouveau certificat médical couvrant l’ensemble des dates concernées. À noter qu’aucun second examen différé ne sera organisé.

Meilleures salutations,

EPFL
CePro/SAC-Etudes

////////////////////

Hello,

We would like to inform you that your absence reported from {{dateFrom}} to {{dateTo}} has been accepted by the Registrar's Office.

Your registration for the following deferred examination(s) has also been accepted:
{{accepted_exams}}

The official examination convocations will be sent to you in due course.

Please note that registration for a deferred examination is final and binding. As stated on the page: https://go.epfl.ch/absence-examen-prope, any absence from a deferred examination will result in the grade "NA" (Not Acquired) being awarded.

If you are unable to attend one or more deferred examinations for medical reasons, we kindly ask you to provide a new medical certificate covering all the examination dates concerned. Please note that no second deferred examination session will be organized.

Best regards,

EPFL
CePro/SAC-Etudes
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch, ged-etu@epfl.ch",
      replyTo: "services.etudiants@epfl.ch",
    },
  },

  absence_accepted_deferred_exams_refused: {
    section: "CEREAL",
    name: "Absence accepted, deferred exams not accepted",
    placeholders: ABSENCE_TREATED_PLACEHOLDERS,
    defaults: {
      subject:
        "Justification d’absence acceptée – Inscription aux examens différés non acceptée/ Justified Absence Accepted – Deferred Exam Registration Not Accepted",
      body: `
Veuillez noter qu’il s’agit d’un message automatique/ Please note that this is an automated message.

---English below---

Bonjour,

Nous vous informons que votre absence déclarée du {{dateFrom}} au {{dateTo}} a été acceptée par le Service académique.

Toutefois, aucune de vos inscriptions aux examens différés liées à cette absence n’a été acceptée.

Vous trouverez de plus amples informations sur la procédure à l’adresse suivante : https://go.epfl.ch/absence-examen-prope

Pour toute question concernant votre situation ou la procédure relative aux examens différés, n’hésitez pas à contacter le Guichet de services aux étudiants à l’adresse services.etudiants@epfl.ch.

Meilleures salutations,

EPFL
CePro/SAC-Etudes

////////////////////

Hello,

We would like to inform you that your absence reported from {{dateFrom}} to {{dateTo}} has been accepted by the Registrar's Office.

However, none of your registrations for deferred examinations related to this absence has been accepted.

More information on the procedure is available at: https://go.epfl.ch/absence-examen-prope

For any questions regarding your situation or the deferred examination procedure, please do not hesitate to contact the Student Services Desk at services.etudiants@epfl.ch.

Best regards,

EPFL
CePro/SAC-Etudes
`,
      to: "{{student.email}}",
      cc: "annonce-absence-examen@groupes.epfl.ch, ged-etu@epfl.ch",
      replyTo: "services.etudiants@epfl.ch",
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
        token: "studentsListFr",
        desc: "French sentence saying that the list is attached, or that nobody is registered",
      },
      {
        token: "studentsListEn",
        desc: "English sentence saying that the list is attached, or that nobody is registered",
      },
      {
        token: "submissionDeadline",
        desc: "Deadline to submit the PDF of the exam: deferred exam date minus 7 days (DD.MM.YYYY)",
      },
    ],
    defaults: {
      subject:
        "[CePro] {{examCode}} - Examen différé du {{examDate}} / Deferred exam on {{examDate}}",
      body: `
---English below---

Chères enseignantes, chers enseignants,

Des étudiant.e.s absent.e.s à l’examen ordinaire et ayant justifié.e.s leur absence selon la procédure, se sont inscrit.e.s pour passer l’examen différé. {{studentsListFr}}
Merci de vous assurer que parmi les étudiant.e.s inscrit.e.s à l’examen différé aucun n’ait passé l’examen ordinaire car cela n’est pas autorisé. Si vous constatez un tel cas merci de prévenir le CePro.

Dépôt de l’examen différé :
Afin de permettre le dépôt de l’examen différé, géré par le CePro, nous vous remercions de bien vouloir compléter le formulaire ci-dessous et de soumettre le fichier PDF de l’examen selon les modalités précisées dans ce formulaire.
https://forms.office.com/e/9JfMpQXq7c (connexion gaspar et VPN)

Le délai est fixé au {{submissionDeadline}} à midi.

Une fois le pdf soumis, le CePro se chargera de l’impression, de la convocation des étudiants, de la surveillance (y compris pour les aménagements). Vous recevrez dans l’après midi de l’examen un email avec le scan des copies des étudiant.es présent.e.s pour correction.

Procédure de soumission des notes :
Lors de la saisie des notes de l'examen ordinaire, nous vous remercions de laisser le champ « Note » vide et de cocher « absent » pour tous les étudiant·e·s absent·e·s figurant sur la liste des inscrits à l’examen différé.
Après l’examen différé, vous disposez d’un délai maximal de 5 jours pour soumettre les notes correspondantes. Lors de la saisie de la note, merci d’indiquer le commentaire « Note examen différé » dans le champ Commentaire note, afin de permettre au Service académique d’identifier clairement l’origine de la note.
Si un·e étudiant·e inscrit·e à l’examen différé ne s’y présente pas, merci de saisir « NA » dans le champ note et d’ajouter le commentaire « Absent·e examen différé » dans le champ Commentaire note.

En cas de questions, n’hésitez pas à nous contacter !
Cordialement,
L’équipe du CePro

////////////////////

Dear teachers,

Students who were absent from the ordinary exam and who justified their absence according to the procedure have registered to take the deferred exam. {{studentsListEn}}
Please make sure that none of the students registered for the deferred exam took the ordinary exam, as this is not allowed. If you notice such a case, please inform the CePro.

Submission of the deferred exam:
To allow the submission of the deferred exam, managed by the CePro, please fill in the form below and submit the PDF file of the exam as specified in this form.
https://forms.office.com/e/9JfMpQXq7c (GASPAR login and VPN)

The deadline is {{submissionDeadline}} at noon.

Once the PDF is submitted, the CePro will take care of the printing, the convocation of the students and the invigilation (including for accommodations). On the afternoon of the exam, you will receive an email with the scans of the papers of the students present, for grading.

Grade submission procedure:
When entering the grades of the ordinary exam, please leave the "Grade" field empty and tick "absent" for all the absent students who appear on the list of students registered for the deferred exam.
After the deferred exam, you have a maximum of 5 days to submit the corresponding grades. When entering the grade, please write the comment "Note examen différé" in the grade comment field, so that the Registrar's Office can clearly identify the origin of the grade.
If a student registered for the deferred exam does not attend it, please enter "NA" in the grade field and add the comment "Absent·e examen différé" in the grade comment field.

If you have any questions, do not hesitate to contact us!
Best regards,
The CePro team
`,
      to: "{{teachers.email}}",
      cc: "cepro-exams@epfl.ch, sac-etudes@epfl.ch",
      replyTo: "",
    },
  },

  deferred_exam_convocation: {
    section: "CEREAL",
    name: "Deferred exam: convocation sent to the students",
    account: "deferred_exams",
    placeholders: [
      { token: "student.email", desc: "Student (email)" },
      { token: "student.firstName", desc: "First name of the student" },
      { token: "student.lastName", desc: "Last name of the student" },
      { token: "examCode", desc: "Exam code" },
      { token: "examName", desc: "Exam name" },
      { token: "examDate", desc: "Date of the deferred exam (DD.MM.YYYY)" },
      { token: "startTime", desc: "Start time of the student (HH:MM)" },
      { token: "endTime", desc: "End time of the student (HH:MM)" },
      { token: "room", desc: "Room" },
      { token: "roomLink", desc: "Link to the room on plan.epfl.ch" },
    ],
    defaults: {
      subject:
        "Convocation à l’examen différé {{examCode}} du {{examDate}} / Deferred exam convocation {{examCode}} on {{examDate}}",
      body: `
---English below---

Bonjour {{student.firstName}} {{student.lastName}},

Nous vous confirmons que vous vous êtes inscrit·e à l’examen différé de {{examCode}} – {{examName}}.

Vous êtes convoqué·e le {{examDate}} à {{startTime}} (heure de début de l’épreuve). Merci de vous présenter 5 minutes avant l’heure indiquée.
L’examen se terminera à {{endTime}}.
Cet horaire inclut un éventuel aménagement dont vous pourriez bénéficier.

Salle : {{room}}
Plan d’accès : {{roomLink}}

En cas de questions, merci de contacter services.etudiants@epfl.ch.

Cordialement,
L’équipe du CePro

////////////////////

Hello {{student.firstName}} {{student.lastName}},

We confirm that you are registered for the deferred exam of {{examCode}} – {{examName}}.

You are required to attend on {{examDate}} at {{startTime}} (start time of the exam). Please arrive 5 minutes before the time indicated.
The exam will end at {{endTime}}.
This schedule includes any accommodations you may be entitled to.

Room: {{room}}
Map: {{roomLink}}

If you have any questions, please contact services.etudiants@epfl.ch.

Best regards,
The CePro team
`,
      to: "{{student.email}}",
      cc: "",
      replyTo: "cepro.ge@epfl.ch",
    },
  },
} satisfies Record<string, TemplateDefinition>

// Keys are derived from the registry, so adding or removing a template is a
// single edit to EMAIL_TEMPLATES above (no separate union to keep in sync).
export type EmailTemplateKey = keyof typeof EMAIL_TEMPLATES

// The template customized by an admin (saved in the DB), otherwise the default of the code
export function resolveTemplate(
  key: EmailTemplateKey,
  customizedTemplate: email_template | null,
): TemplateContent {
  const { defaults } = EMAIL_TEMPLATES[key]
  return {
    subject: customizedTemplate?.subject ?? defaults.subject,
    body: customizedTemplate?.body ?? defaults.body,
    to: customizedTemplate?.recipients_to ?? defaults.to,
    cc: customizedTemplate?.recipients_cc ?? defaults.cc,
    replyTo: customizedTemplate?.reply_to ?? defaults.replyTo,
  }
}
