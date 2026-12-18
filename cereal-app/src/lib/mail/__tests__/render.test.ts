import { describe, expect, it } from "vitest"

import { renderString } from "../render"

describe("renderString", () => {
  it("replaces each token with its value", () => {
    expect(
      renderString("{{examCode}} on {{ date }} for {{registrant.email}}", {
        examCode: "CS-101",
        date: "2026-12-14",
        "registrant.email": "ada@epfl.ch",
      }),
    ).toBe("CS-101 on 2026-12-14 for ada@epfl.ch")
  })

  it("replaces every occurrence of a token", () => {
    expect(renderString("{{code}} / {{code}}", { code: "CS-101" })).toBe(
      "CS-101 / CS-101",
    )
  })

  it("writes numbers as text", () => {
    expect(renderString("{{boxes}} boxes", { boxes: 3 })).toBe("3 boxes")
  })

  it("replaces unknown, null and undefined values with an empty string", () => {
    expect(
      renderString("[{{unknown}}][{{empty}}][{{missing}}]", {
        empty: null,
        missing: undefined,
      }),
    ).toBe("[][][]")
  })

  it("leaves the text without tokens unchanged", () => {
    expect(renderString("Hello {name}", { name: "Ada" })).toBe("Hello {name}")
  })
})
