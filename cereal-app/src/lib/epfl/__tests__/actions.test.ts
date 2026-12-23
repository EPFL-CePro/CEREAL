import { beforeEach, describe, expect, it, vi } from "vitest"

import { auth } from "@/auth"
import {
  fetchCourses,
  fetchGroupPersons,
  fetchGroups,
  fetchPersonBySciper,
  fetchPersons,
} from "@/lib/epfl/actions"

vi.mock("@/auth", () => ({ auth: vi.fn() }))

const mockSession = (session: unknown) =>
  vi.mocked(auth as () => Promise<unknown>).mockResolvedValue(session)

const fetchMock = vi.fn()

const actions: [string, () => Promise<unknown>][] = [
  ["fetchPersons", () => fetchPersons("doe")],
  ["fetchGroups", () => fetchGroups("cepro")],
  ["fetchGroupPersons", () => fetchGroupPersons("S00001")],
  ["fetchPersonBySciper", () => fetchPersonBySciper("123456")],
  ["fetchCourses", () => fetchCourses("2026-2027")],
]

beforeEach(() => {
  vi.clearAllMocks()
  vi.stubGlobal("fetch", fetchMock)
  fetchMock.mockImplementation(async () => Response.json([]))
})

describe.each(actions)("%s", (_name, callAction) => {
  it("refuses a visitor without a session, before any API call", async () => {
    mockSession(null)

    await expect(callAction()).rejects.toThrow("Unauthorized")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("calls the API for a logged in user", async () => {
    mockSession({ user: { sciper: "123456" } })

    await callAction()
    expect(fetchMock).toHaveBeenCalledOnce()
  })
})
