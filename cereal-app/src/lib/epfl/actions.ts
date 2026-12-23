"use server"
// The only EPFL and Oasis calls that the browser can make. Server code uses epfl-api.ts and oasis-api.ts directly.

import { requireUser } from "@/lib/auth/require-permission"
import * as epflApi from "@/lib/epfl/epfl-api"
import * as oasisApi from "@/lib/epfl/oasis-api"
import {
  type CourseSelectOption,
  type EPFLUser,
  type SelectOption,
} from "@/lib/epfl/types"

export async function fetchPersons(query: string): Promise<SelectOption[]> {
  await requireUser()
  return epflApi.fetchPersons(query)
}

export async function fetchGroups(query: string): Promise<SelectOption[]> {
  await requireUser()
  return epflApi.fetchGroups(query)
}

export async function fetchGroupPersons(
  groupId: string,
): Promise<SelectOption[]> {
  await requireUser()
  return epflApi.fetchGroupPersons(groupId)
}

export async function fetchPersonBySciper(sciper: string): Promise<EPFLUser> {
  await requireUser()
  return epflApi.fetchPersonBySciper(sciper)
}

export async function fetchCourses(
  academicYear?: string,
): Promise<CourseSelectOption[]> {
  await requireUser()
  return oasisApi.fetchCourses(academicYear)
}
