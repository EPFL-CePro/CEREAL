import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { crepSubscriptionSchema } from "@/app/lib/crep-subscription/schema"

const specs = {
  exam_students: 120,
  exam_pages: 8,
  paper_format: "A3",
  paper_color: "greyscale",
  print: "recto-verso",
  need_scan: true,
}

const pdf = new File(["%PDF"], "exam.pdf", { type: "application/pdf" })

const validInput = {
  course: {
    value: "CS-101",
    label: "CS-101 - Intro",
    exam: {
      code: "CS-101",
      title: "Intro",
      teachers: [{ firstname: "Ada", name: "Lovelace" }],
    },
  },
  examDate: "2026-11-20",
  desiredDeliveryDate: "2026-11-19",
  isReserved: false,
  files: [{ file: pdf, specs }],
  financialCenter: "1234",
  contact: "123456",
  authorizedPersons: ["654321"],
  remark: "",
}

// Error message of a field, e.g. "files.0.specs.exam_pages"
function errorAt(input: unknown, path: string) {
  const result = crepSubscriptionSchema.safeParse(input)
  return result.error?.issues.find((issue) => issue.path.join(".") === path)
    ?.message
}

// Today is Wednesday 14 October 2026
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] })
  vi.setSystemTime(new Date(2026, 9, 14, 10, 0))
})
afterEach(() => {
  vi.useRealTimers()
})

describe("crepSubscriptionSchema", () => {
  it("accepts a valid subscription and keeps the course teachers", () => {
    const result = crepSubscriptionSchema.safeParse(validInput)

    expect(result.success).toBe(true)
    expect(result.data?.course).toEqual({
      exam: {
        code: "CS-101",
        title: "Intro",
        teachers: [{ firstname: "Ada", name: "Lovelace" }],
      },
    })
  })

  it("coerces the print settings sent as strings by the inputs", () => {
    const result = crepSubscriptionSchema.safeParse({
      ...validInput,
      files: [
        {
          file: pdf,
          specs: { ...specs, exam_students: "120", exam_pages: "8" },
        },
      ],
    })

    expect(result.data?.files[0].specs).toMatchObject({
      exam_students: 120,
      exam_pages: 8,
    })
  })

  it("asks to select a course", () => {
    expect(errorAt({ ...validInput, course: undefined }, "course")).toBe(
      "Please select a course.",
    )
  })

  it("rejects a desired delivery date later than the exam date", () => {
    expect(
      errorAt(
        { ...validInput, desiredDeliveryDate: "2026-11-21" },
        "desiredDeliveryDate",
      ),
    ).toBe("Desired delivery date cannot be later than the exam date.")
  })

  it("accepts a delivery on the exam day", () => {
    expect(
      crepSubscriptionSchema.safeParse({
        ...validInput,
        desiredDeliveryDate: "2026-11-20",
      }).success,
    ).toBe(true)
  })

  it("rejects dates that are not after today", () => {
    const input = {
      ...validInput,
      examDate: "2026-10-14",
      desiredDeliveryDate: "2026-10-13",
    }

    expect(errorAt(input, "examDate")).toBeDefined()
    expect(errorAt(input, "desiredDeliveryDate")).toBeDefined()
  })

  it("asks for at least one file", () => {
    expect(errorAt({ ...validInput, files: [] }, "files")).toBe(
      "Please upload at least one file.",
    )
  })

  it("requires a real file when the exam is not reserved", () => {
    expect(
      errorAt({ ...validInput, files: [{ file: null, specs }] }, "files"),
    ).toBe("Please upload at least one file.")
  })

  it("accepts a reserved exam without file", () => {
    expect(
      crepSubscriptionSchema.safeParse({
        ...validInput,
        isReserved: true,
        files: [{ file: null, specs }],
      }).success,
    ).toBe(true)
  })

  it("only accepts PDF files", () => {
    const text = new File(["hello"], "exam.txt", { type: "text/plain" })

    expect(
      errorAt(
        { ...validInput, files: [{ file: text, specs }] },
        "files.0.file",
      ),
    ).toBe("Only PDF files are accepted.")
  })

  it("checks the print settings of each file", () => {
    expect(
      errorAt(
        {
          ...validInput,
          files: [{ file: pdf, specs: { ...specs, exam_pages: 6 } }],
        },
        "files.0.specs.exam_pages",
      ),
    ).toBe(
      "When printing in A3, the number of pages per document must be a multiple of 4.",
    )
    expect(
      errorAt(
        {
          ...validInput,
          files: [{ file: pdf, specs: { ...specs, exam_students: 0 } }],
        },
        "files.0.specs.exam_students",
      ),
    ).toBe("The number of copies must be at least 1.")
  })

  it("rejects a financial center that is not 4 digits", () => {
    expect(
      errorAt({ ...validInput, financialCenter: "FC1234" }, "financialCenter"),
    ).toBe("Insert a correct financial center.")
  })

  it("rejects an invalid authorized person", () => {
    expect(
      errorAt(
        { ...validInput, authorizedPersons: ["12"] },
        "authorizedPersons.0",
      ),
    ).toBe("Please select a valid authorized person.")
  })

  it("accepts no authorized person", () => {
    expect(
      crepSubscriptionSchema.safeParse({
        ...validInput,
        authorizedPersons: undefined,
      }).success,
    ).toBe(true)
  })
})
