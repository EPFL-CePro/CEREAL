import z from "zod"

import { formatDateInputValue } from "@/app/lib/dates/date-time"

// Reusable zod fields, shared by the form schemas

const todayString = () => formatDateInputValue(new Date())

/** Required YYYY-MM-DD date that must be after today */
export const futureDate = (label: string) =>
  z.iso
    .date(`Please select ${label}.`)
    .refine((d) => d > todayString(), `The ${label} must be after today.`)

/** A numeric id, either as an n-digit string or as a positive integer */
export const numericId = (digits: number, message: string) =>
  z.union(
    [
      z
        .string(message)
        .trim()
        .regex(new RegExp(`^\\d{${digits}}$`), message),
      z.number(message).int(message).positive(message),
    ],
    message,
  )

export const sciper = (message: string) => numericId(6, message)
