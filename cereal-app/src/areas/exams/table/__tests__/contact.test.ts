import { describe, expect, it } from "vitest"

import {
  formatContact,
  getContactSearchText,
  parseContact,
} from "@/areas/exams/table/utils/contact"

describe("parseContact", () => {
  it("parses a contact stored as a JSON string", () => {
    const ada = { firstname: "Ada", lastname: "Lovelace" }

    expect(parseContact(JSON.stringify(ada))).toEqual(ada)
  })

  it("takes a string that is not JSON as a sciper", () => {
    expect(parseContact("G123456")).toEqual({ sciper: "G123456" })
  })
})

describe("formatContact", () => {
  it("falls back on the name, then the email, then the sciper", () => {
    expect(
      formatContact({
        firstname: "Ada",
        lastname: "Lovelace",
        email: "a@b.ch",
      }),
    ).toBe("Ada Lovelace (a@b.ch)")
    expect(formatContact({ email: " a@b.ch ", sciper: "123456" })).toBe(
      "a@b.ch",
    )
    expect(formatContact({ sciper: "123456" })).toBe("123456")
  })

  it('shows "Not set" when the fields are only spaces', () => {
    expect(formatContact({ email: "  " })).toBe("Not set")
  })
})

describe("getContactSearchText", () => {
  it("joins the set fields in lower case", () => {
    expect(
      getContactSearchText({
        firstname: "Ada",
        lastname: null,
        email: "A@B.ch",
      }),
    ).toBe("ada a@b.ch")
  })
})
