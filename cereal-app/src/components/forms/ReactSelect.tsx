"use client"
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
} from "react"

import {
  type Control,
  Controller,
  type ControllerRenderProps,
  type FieldValues,
  type Path,
} from "react-hook-form"
import Select from "react-select"
import AsyncSelect from "react-select/async"
import { toast } from "sonner"

import FieldBase, {
  type FieldProps,
  type FieldStatus,
} from "@/components/forms/primitives/FieldBase"
import {
  fetchGroupPersons,
  fetchGroups,
  fetchPersonBySciper,
  fetchPersons,
} from "@/lib/epfl/epfl-api"
import { fetchCourses } from "@/lib/epfl/oasis-api"
import { type SelectOption } from "@/lib/epfl/types"
import { reloadIfOutdatedAction } from "@/lib/server-actions/outdated-action"

import CustomOption from "./CustomOption"

import type {
  OptionProps,
  GroupBase,
  OptionsOrGroups,
  Theme,
  StylesConfig,
} from "react-select"

function isSelectOption(value: unknown): value is SelectOption {
  return Boolean(
    value && typeof value === "object" && "value" in value && "label" in value,
  )
}

export interface SelectProps<T extends FieldValues> extends Omit<
  FieldProps,
  "label"
> {
  control: Control<T>
  label?: string
  placeholder: string
  name: Path<T>
  isMultiChoice: boolean
  containCourses?: boolean
  instanceId?: string | number
  academicYear?: string
}

// react-select is styled in JS, so the status border colors are set here (Tailwind orange-500 / danger-500)
const statusBorderColors: Record<FieldStatus, string | undefined> = {
  default: undefined,
  warning: "#f97316",
  error: "var(--color-danger-500)",
}

async function fetchOasisCourses(
  academicYear?: string,
): Promise<SelectOption[]> {
  const list = (await fetchCourses(academicYear && academicYear)) || []
  return list
}

const isEmptyValue = (value: unknown) =>
  !value || (Array.isArray(value) && value.length === 0)

type SelectFieldProps<T extends FieldValues> = {
  field: ControllerRenderProps<T>
  placeholder: string
  inputId: string
  name: Path<T>
  isMultiChoice: boolean
  containCourses?: boolean
  instanceId?: string | number
  disabled?: boolean
  academicYear?: string
  status: FieldStatus
  invalid?: true
}

function SelectField<T extends FieldValues>({
  field,
  placeholder,
  inputId,
  name,
  isMultiChoice,
  containCourses,
  instanceId,
  disabled,
  academicYear,
  status,
  invalid,
}: SelectFieldProps<T>) {
  const timeoutRef = useRef<NodeJS.Timeout | number>(0)
  const PAGE_SIZE = 10
  const allCoursesRef = useRef<SelectOption[] | null>(null)
  const allCoursesAcademicYearRef = useRef<string | undefined>(undefined)
  const filteredCoursesRef = useRef<SelectOption[]>([])
  const displayedCoursesRef = useRef<SelectOption[]>([])
  const currentQueryRef = useRef<string>("")
  const pageRef = useRef<number>(1)
  const latestCoursesRequestRef = useRef(0)
  const previousAcademicYearRef = useRef(academicYear)

  const [selected, setSelected] = useState<
    SelectOption | SelectOption[] | null
  >(() =>
    isMultiChoice &&
    !(containCourses && name === "course") &&
    isEmptyValue(field.value)
      ? []
      : null,
  )
  const [courseDisplayed, setCourseDisplayed] = useState<SelectOption[]>([])
  const [courseLoading, setCourseLoading] = useState(false)

  const formatOption = useCallback(
    (option: SelectOption) => {
      if (option.group) {
        return <div>👥 {option.group.name}</div>
      }
      const p = option.person
      if (p) {
        return (
          <div>
            {name === "authorizedPersons" ? "👤 " : null}
            {p.firstname} {p.lastname} {p.email ? `- ${p.email}` : null}
          </div>
        )
      }
      return option.label
    },
    [name],
  )

  const theme = useCallback((themeArg: Theme): Theme => {
    return {
      ...themeArg,
      borderRadius: 9,
      colors: {
        ...themeArg.colors,
        primary25:
          "color-mix(in oklab, var(--color-primary-500) 10%, transparent)",
        primary: "var(--color-primary-500)",
      },
      fontWeight: "bolder" as unknown as Theme["spacing"],
      fontSize: "24px" as unknown as Theme["spacing"],
    } as Theme
  }, [])

  const customStyles = useMemo<
    StylesConfig<SelectOption, boolean, GroupBase<SelectOption>>
  >(
    () => ({
      control: (styles) => ({
        ...styles,
        backgroundColor: "white",
        borderColor: statusBorderColors[status] ?? styles.borderColor,
        ":focus-within": {
          borderColor: "var(--color-primary)",
          boxShadow: "0 0 0 1px var(--color-primary)",
        },
        padding: "4px",
      }),
      multiValueLabel: (styles) => ({
        ...styles,
        fontWeight: "500",
      }),
      option: (styles, { isSelected }) => ({
        ...styles,
        fontWeight: isSelected ? "600" : "normal",
      }),
    }),
    [status],
  )

  // Load options (people / courses)
  const loadOptions = useCallback(
    async (
      inputValue: string,
      callback?: (
        opts: OptionsOrGroups<SelectOption, GroupBase<SelectOption>>,
      ) => void,
    ) => {
      // If it is not a `courses` select, it means that API calls are made. That's why we wait at least 3 chars.
      if (
        !(containCourses && name === "course") &&
        (!inputValue || inputValue.length < 3)
      ) {
        return []
      }

      // Fetching persons
      return new Promise<
        OptionsOrGroups<SelectOption, GroupBase<SelectOption>>
      >((resolve) => {
        clearTimeout(timeoutRef.current as number)
        timeoutRef.current = setTimeout(async () => {
          try {
            // The authorized persons select also searches EPFL groups
            const [persons, groups] = await Promise.all([
              fetchPersons(inputValue),
              name === "authorizedPersons"
                ? fetchGroups(inputValue)
                : Promise.resolve([]),
            ])
            const items = [...persons, ...groups]
            resolve(items)
            if (callback) callback(items)
          } catch (e) {
            if (reloadIfOutdatedAction(e)) return
            console.error("Failed to fetch persons", e)
            resolve([])
            if (callback) callback([])
          }
        }, 1000)
      })
    },
    [containCourses, name],
  )

  // Clears the selection when the form value is emptied (reset(), ...)
  const [previousValue, setPreviousValue] = useState(field.value)
  if (previousValue !== field.value) {
    setPreviousValue(field.value)
    if (!(containCourses && name === "course") && isEmptyValue(field.value)) {
      setSelected(isMultiChoice ? [] : null)
    }
  }

  // Resolve the displayed option from the form value (default value, reset(), ...)
  useEffect(() => {
    if (isMultiChoice || containCourses || !field.value) return
    if (
      isSelectOption(selected) &&
      String(selected.value) === String(field.value)
    )
      return

    let cancelled = false

    ;(async () => {
      try {
        const person = await fetchPersonBySciper(String(field.value))
        if (!person || cancelled) return

        setSelected({
          value: Number(person.id),
          label:
            `${person.firstname} ${person.lastname}`.trim() || person.email,
          person: {
            id: Number(person.id),
            firstname: person.firstname,
            lastname: person.lastname,
            email: person.email,
            sciper: person.id,
          },
        })
      } catch (e) {
        if (reloadIfOutdatedAction(e)) return
        console.error("Failed to resolve person", e)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [containCourses, field.value, isMultiChoice, selected])

  const ensureCoursesLoaded = useCallback(
    async (query = "") => {
      const requestAcademicYear = academicYear
      const shouldFetchCourses =
        !allCoursesRef.current ||
        allCoursesAcademicYearRef.current !== requestAcademicYear

      if (shouldFetchCourses) {
        const requestId = latestCoursesRequestRef.current + 1
        latestCoursesRequestRef.current = requestId
        setCourseLoading(true)
        try {
          const all = await fetchOasisCourses(requestAcademicYear)
          if (latestCoursesRequestRef.current !== requestId) return
          allCoursesRef.current = all ?? []
          allCoursesAcademicYearRef.current = requestAcademicYear
        } catch (e) {
          if (reloadIfOutdatedAction(e)) return
          if (latestCoursesRequestRef.current !== requestId) return
          toast.error(`Failed to load courses, ${e}`)
          allCoursesRef.current = []
          allCoursesAcademicYearRef.current = requestAcademicYear
        } finally {
          if (latestCoursesRequestRef.current === requestId) {
            setCourseLoading(false)
          }
        }
      }

      const q = query.trim().toLowerCase()
      currentQueryRef.current = q
      pageRef.current = 1

      const filtered = (allCoursesRef.current || []).filter((c) =>
        c.label.toLowerCase().includes(q),
      )
      filteredCoursesRef.current = filtered

      const slice = filtered.slice(0, PAGE_SIZE)
      displayedCoursesRef.current = slice
      setCourseDisplayed(slice)
    },
    [PAGE_SIZE, academicYear],
  )

  useEffect(() => {
    if (!(containCourses && name === "course")) return
    if (previousAcademicYearRef.current === academicYear) return

    previousAcademicYearRef.current = academicYear
    latestCoursesRequestRef.current += 1
    allCoursesRef.current = null
    allCoursesAcademicYearRef.current = undefined
    filteredCoursesRef.current = []
    displayedCoursesRef.current = []
    currentQueryRef.current = ""
    pageRef.current = 1
    setCourseDisplayed([])
    setCourseLoading(false)
    field.onChange(isMultiChoice ? [] : null)
    void ensureCoursesLoaded("")
  }, [
    academicYear,
    containCourses,
    ensureCoursesLoaded,
    field,
    isMultiChoice,
    name,
  ])

  const loadMoreCourses = useCallback(() => {
    const filtered = filteredCoursesRef.current || []
    if (displayedCoursesRef.current.length >= filtered.length) return

    pageRef.current = pageRef.current + 1
    const end = pageRef.current * PAGE_SIZE
    const slice = filtered.slice(0, end)
    displayedCoursesRef.current = slice
    setCourseDisplayed(slice)
  }, [PAGE_SIZE])

  // Courses select
  if (containCourses && name === "course") {
    return (
      <Select<SelectOption, boolean, GroupBase<SelectOption>>
        options={courseDisplayed}
        isLoading={courseLoading}
        value={isSelectOption(field.value) ? field.value : null}
        getOptionValue={(opt) => String(opt.value)}
        formatOptionLabel={formatOption}
        theme={theme}
        styles={customStyles}
        isMulti={isMultiChoice}
        isClearable
        classNamePrefix="custom-option"
        components={{
          Option: CustomOption as ComponentType<
            OptionProps<SelectOption, boolean, GroupBase<SelectOption>>
          >,
        }}
        placeholder={placeholder}
        inputId={inputId}
        onChange={async (selectedOption) => {
          if (isMultiChoice) {
            const opts = Array.isArray(selectedOption) ? selectedOption : []
            field.onChange(opts)
          } else {
            const opt = selectedOption ? (selectedOption as SelectOption) : null
            field.onChange(opt)
          }
        }}
        onMenuOpen={() => ensureCoursesLoaded(currentQueryRef.current)}
        onInputChange={(newValue) => {
          void ensureCoursesLoaded(newValue || "")
          return newValue
        }}
        onMenuScrollToBottom={() => {
          loadMoreCourses()
        }}
        filterOption={null}
        instanceId={instanceId ?? `${name}-course-select`}
        isDisabled={disabled}
        aria-invalid={invalid}
      />
    )
  }

  // People select
  return (
    <AsyncSelect<SelectOption, boolean, GroupBase<SelectOption>>
      cacheOptions
      defaultOptions={containCourses ? false : true}
      loadOptions={loadOptions}
      value={
        isMultiChoice
          ? Array.isArray(selected)
            ? selected
            : []
          : (selected as SelectOption | null)
      }
      getOptionValue={(opt) => String(opt.value)}
      formatOptionLabel={containCourses ? undefined : formatOption}
      theme={theme}
      styles={customStyles}
      isMulti={isMultiChoice}
      isClearable
      classNamePrefix="custom-option"
      components={{
        Option: CustomOption as ComponentType<
          OptionProps<SelectOption, boolean, GroupBase<SelectOption>>
        >,
      }}
      placeholder={placeholder}
      inputId={inputId}
      onChange={async (selectedOption) => {
        if (isMultiChoice) {
          const opts = Array.isArray(selectedOption)
            ? (selectedOption as SelectOption[])
            : []

          // Replace selected groups by their individual members
          const expanded: SelectOption[] = []
          for (const opt of opts) {
            if (opt.group) {
              try {
                expanded.push(...(await fetchGroupPersons(opt.group.id)))
              } catch (e) {
                if (reloadIfOutdatedAction(e)) return
                console.error("Failed to fetch group members", e)
              }
            } else {
              expanded.push(opt)
            }
          }

          // Deduplicate by sciper (member selected individually or present in several groups)
          const seen = new Set<string>()
          const deduped = expanded.filter((o) => {
            const key = String(o.value)
            if (seen.has(key)) return false
            seen.add(key)
            return true
          })

          field.onChange(deduped.map((s) => Number(s.value)))
          setSelected(deduped)
        } else {
          const val = selectedOption
            ? Number((selectedOption as SelectOption).value)
            : null
          field.onChange(val)
          setSelected(selectedOption as SelectOption | null)
        }
      }}
      filterOption={null}
      noOptionsMessage={({ inputValue }) => {
        if (inputValue) return `No results for "${inputValue}"`
        return `Type at least 3 chars...`
      }}
      instanceId={instanceId ?? `${name}-async-select`}
      isDisabled={disabled}
      aria-invalid={invalid}
    />
  )
}

// Select wrapper
export default function SelectController<T extends FieldValues>({
  control,
  placeholder,
  name,
  isMultiChoice,
  containCourses,
  instanceId,
  academicYear,
  ...fieldProps
}: SelectProps<T>) {
  return (
    <FieldBase {...fieldProps}>
      {({ id, status, disabled, aria }) => (
        <Controller
          name={name}
          control={control}
          render={({ field }) => (
            <SelectField
              field={field}
              placeholder={placeholder}
              inputId={id}
              name={name}
              isMultiChoice={isMultiChoice}
              containCourses={containCourses}
              instanceId={instanceId}
              disabled={disabled}
              academicYear={academicYear}
              status={status}
              invalid={aria["aria-invalid"]}
            />
          )}
        />
      )}
    </FieldBase>
  )
}
