// prisma/seed/data/exam-statuses.ts
export const examStatuses = [
  { id: 1, code: "CANCELED", name: "Canceled", color: "#9a9a9a" },
  {
    id: 2,
    code: "REGISTERED",
    name: "Subscription for CePro Services registered",
    color: "#f535f5",
  },
  {
    id: 3,
    code: "PREP-TEACH",
    name: "Preparation : teacher",
    color: "#eaeae9",
  },
  {
    id: 4,
    code: "PREP-2COMPILE",
    name: "Preparation : files to compile",
    color: "#eeb290",
  },
  {
    id: 5,
    code: "PREP-2CHECK",
    name: "Preparation : files to check by teacher",
    color: "#e99363",
  },
  {
    id: 6,
    code: "PREP-2PRINT",
    name: "Preparation : files to print",
    color: "#90c8ee",
  },
  {
    id: 7,
    code: "PRINTING",
    name: "Copies printing @Repro",
    color: "#fd0000",
  },
  {
    id: 8,
    code: "PICK-UP",
    name: "Copies to pick-up @Repro",
    color: "#7100ff",
  },
  { id: 9, code: "PICKED-UP", name: "Copies picked-up", color: "#00c2ba" },
  {
    id: 10,
    code: "WAIT-SCAN",
    name: "Waiting for scanning",
    color: "#eaeae9",
  },
  { id: 11, code: "REP-CUT", name: "Cutting @Repro", color: "#f3fd01" },
  { id: 12, code: "2SCAN", name: "Copies to scan", color: "#e99363" },
  { id: 13, code: "SCANNED", name: "Copies scanned", color: "#ffc2ba" },
  {
    id: 14,
    code: "WAIT-TEACH",
    name: "Waiting for teacher",
    color: "#eaeae9",
  },
  { id: 15, code: "FINISHED", name: "Finished", color: "#4cba4b" },
  {
    id: 16,
    code: "TO-CONTACT",
    name: "CePro Team member needs to contact the contact person",
    color: "#78226F",
  },
]
