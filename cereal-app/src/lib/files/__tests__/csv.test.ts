import { describe, expect, it } from "vitest"

import { toCsv } from "../csv"

const BOM = "﻿"

describe("toCsv", () => {
  it("joins the fields with commas and the rows with CRLF, after a BOM", () => {
    expect(
      toCsv([
        ["A", "B"],
        [1, "x"],
      ]),
    ).toBe(`${BOM}A,B\r\n1,x\r\n`)
  })

  it("keeps empty fields", () => {
    expect(toCsv([["", "a", ""]])).toBe(`${BOM},a,\r\n`)
  })

  it("quotes the fields containing a comma, a quote or a line break", () => {
    expect(toCsv([['Jo "J"', "Doe, Jr", "a\nb"]])).toBe(
      `${BOM}"Jo ""J""","Doe, Jr","a\nb"\r\n`,
    )
  })

  it("quotes the fields containing a carriage return", () => {
    expect(toCsv([["a\rb", "a\r\nb"]])).toBe(`${BOM}"a\rb","a\r\nb"\r\n`)
  })

  it("leaves the other fields unquoted, semicolons and accents included", () => {
    expect(toCsv([["a;b", "Émilie", "x|y"]])).toBe(`${BOM}a;b,Émilie,x|y\r\n`)
  })

  it("writes numbers as they are", () => {
    expect(toCsv([[0, -1.5, 245]])).toBe(`${BOM}0,-1.5,245\r\n`)
  })

  it("keeps the order of the rows and of the fields", () => {
    expect(
      toCsv([
        ["b", "a"],
        ["2", "1"],
        ["4", "3"],
      ]),
    ).toBe(`${BOM}b,a\r\n2,1\r\n4,3\r\n`)
  })

  it("writes only the BOM and a line break when there are no rows", () => {
    expect(toCsv([])).toBe(`${BOM}\r\n`)
  })
})
