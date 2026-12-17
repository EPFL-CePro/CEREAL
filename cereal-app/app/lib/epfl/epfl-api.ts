"use server"
import { logger } from "@/app/lib/logger"
import { type GroupUser } from "@/types/groupUser"
import { type SelectOption } from "@/types/selectOption"
import { type EPFLUser } from "@/types/user"

const log = logger.child({ module: "epfl-api" })

const EPFL_API_ORIGIN = "https://api.epfl.ch"
const EPFL_API_BASE = `${EPFL_API_ORIGIN}/v1`
const getApiEpflCredentials = () =>
  Buffer.from(
    `${process.env.EPFL_API_USERNAME}:${process.env.EPFL_API_PASSWORD}`,
  ).toString("base64")

const SCIPER_REGEX = /^\d{6}$/

function assertSciper(sciper: string): void {
  if (!SCIPER_REGEX.test(sciper)) {
    throw new Error("Invalid SCIPER")
  }
}

function epflFetch(url: string | URL, revalidate?: number) {
  if (new URL(url).origin !== EPFL_API_ORIGIN) {
    throw new Error("Invalid EPFL API URL")
  }

  const headers = new Headers()
  headers.set("Authorization", `Basic ${getApiEpflCredentials()}`)
  return fetch(url, {
    method: "GET",
    headers,
    ...(revalidate && { next: { revalidate } }),
  }).then(
    (res) => {
      if (!res.ok) {
        log.warn({ url: String(url), status: res.status }, "EPFL API error")
      }
      return res
    },
    (err: unknown) => {
      log.error({ err, url: String(url) }, "EPFL API unreachable")
      throw err
    },
  )
}

// Null if the EPFL API answers with an error
async function epflJson(url: string | URL) {
  const res = await epflFetch(url)
  return res.ok ? res.json() : null
}

// Check that a financial center (FC) exists. Returns an error message if the EPFL API could not be reached.
export async function validateFinancialCenter(
  financialCenter: string,
): Promise<boolean | string> {
  const url = new URL(`${EPFL_API_BASE}/funds`)
  url.searchParams.set("cfs", `FC${financialCenter}`)
  url.searchParams.set("pagesize", "1")

  try {
    const res = await epflFetch(url)
    if (!res.ok) return `EPFL API error (${res.status})`
    const data = await res.json()
    return data.count > 0
  } catch {
    return "EPFL API unreachable"
  }
}

export async function fetchPersons(query: string): Promise<SelectOption[]> {
  const url = `${EPFL_API_BASE}/persons?query=${encodeURIComponent(query)}`
  const data = await epflJson(url)
  if (!data?.persons) return []
  return data.persons
    .map(
      (p: {
        id: string
        firstname: string
        lastname: string
        email: string
      }) => ({
        value: Number(p.id),
        label: `${p.firstname} ${p.lastname}`.trim() || p.email,
        person: {
          id: Number(p.id),
          firstname: p.firstname,
          lastname: p.lastname,
          email: p.email,
          sciper: p.id,
        },
      }),
    )
    .filter((o: SelectOption) => !!o.value && !!o.person?.email)
}

export async function fetchGroups(query: string): Promise<SelectOption[]> {
  const url = `${EPFL_API_BASE}/groups?name=${encodeURIComponent(query)}`
  const data = await epflJson(url)
  if (!data?.groups) return []
  return data.groups.map((g: { id: string; name: string }) => ({
    value: g.id,
    label: g.name,
    group: {
      id: g.id,
      name: g.name,
    },
  }))
}

export async function fetchGroupPersons(
  groupId: string,
): Promise<SelectOption[]> {
  const url = `${EPFL_API_BASE}/groups/${encodeURIComponent(groupId)}/persons?pagesize=0`
  const data = await epflJson(url)
  if (!data?.persons) return []
  return data.persons
    .map(
      (p: { id: string; display: string; email: string; type?: string }) => ({
        value: Number(p.id),
        label: p.display,
        person: {
          id: Number(p.id),
          firstname: p.display,
          email: p.email,
          sciper: p.id,
        },
      }),
    )
    .filter(
      (o: SelectOption) =>
        !!o.value && !isNaN(Number(o.value)) && !!o.person?.email,
    )
}

export async function fetchPersonBySciper(sciper: string): Promise<EPFLUser> {
  assertSciper(sciper)
  const url = `${EPFL_API_BASE}/persons/${sciper}`
  const res = await epflFetch(url)
  const data = await res.json()
  return data
}

export async function fetchMultiplePersonsBySciper(
  scipersWithCommas: string,
): Promise<EPFLUser[]> {
  const scipers = scipersWithCommas.split(",").filter(Boolean)
  if (scipers.length === 0) return []
  scipers.forEach(assertSciper)

  const url = `${EPFL_API_BASE}/persons?ids=${encodeURIComponent(scipers.join(","))}`
  const data = await epflJson(url)
  if (!data) return []
  return data.persons
}

const EMAILS_BATCH_SIZE = 10

// Email of each sciper, in batches so the URL stays short. Cached if revalidate (seconds) is given
export async function fetchEmailsBySciper(
  scipers: string[],
  revalidate?: number,
): Promise<Record<string, string>> {
  // Sorted so the same scipers give the same URLs, and so the same cache entries
  const validScipers = [...new Set(scipers)]
    .filter((sciper) => SCIPER_REGEX.test(sciper))
    .sort()

  const batches: string[][] = []
  for (let i = 0; i < validScipers.length; i += EMAILS_BATCH_SIZE) {
    batches.push(validScipers.slice(i, i + EMAILS_BATCH_SIZE))
  }

  const results = await Promise.all(
    batches.map(async (batch) => {
      const url = `${EPFL_API_BASE}/persons?ids=${encodeURIComponent(batch.join(","))}`
      const res = await epflFetch(url, revalidate)
      return res.ok ? ((await res.json()).persons as EPFLUser[]) : []
    }),
  )

  return Object.fromEntries(
    results
      .flat()
      .filter((person) => person.email)
      .map((person) => [String(person.id), person.email]),
  )
}

export async function fetchCeproAdminsIT(): Promise<GroupUser[]> {
  const url = `${EPFL_API_BASE}/groups/CePro_admin_IT/members`
  const res = await epflFetch(url, 60 * 60 * 24) // Cached 1 day
  if (!res.ok) throw new Error(`EPFL API error (${res.status})`)
  const data = await res.json()
  return data.members
}
