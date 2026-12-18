"use client"
import { useEffect, useRef, useState } from "react"

import Link from "next/link"
import { usePathname } from "next/navigation"

import { ChevronDownIcon } from "@heroicons/react/16/solid"
import { Bars3Icon, XMarkIcon } from "@heroicons/react/24/outline"

import { navIcons } from "@/lib/navigation/nav-icons"

import type { NavGroup, NavLink } from "@/lib/navigation/navigation"

const linkClass = (isActive: boolean) =>
  `flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm font-medium whitespace-nowrap ${isActive ? "bg-primary text-white" : "hover:bg-(--background-secondary)"}`

interface NavLinksProps {
  groups: NavGroup[]
}

export function NavLinks({ groups }: NavLinksProps) {
  const pathname = usePathname()
  const [openGroup, setOpenGroup] = useState<string | null>(null)
  const [mobileOpen, setMobileOpen] = useState(false)
  const navRef = useRef<HTMLDivElement>(null)

  // Several links can match as prefixes. only the longest one is the active page.
  const activeUrl = groups
    .flatMap((group) => group.links)
    .filter(({ url }) => pathname === url || pathname.startsWith(`${url}/`))
    .sort((a, b) => b.url.length - a.url.length)[0]?.url

  // close the open menu after navigating, on outside click and on Escape
  const [previousPathname, setPreviousPathname] = useState(pathname)
  if (previousPathname !== pathname) {
    setPreviousPathname(pathname)
    setOpenGroup(null)
    setMobileOpen(false)
  }
  useEffect(() => {
    const close = () => {
      setOpenGroup(null)
      setMobileOpen(false)
    }
    const onClick = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close()
    }
    // pointerdown also fires on touch, mousedown doesn't always on mobile
    document.addEventListener("pointerdown", onClick)
    document.addEventListener("keydown", onKey)
    return () => {
      document.removeEventListener("pointerdown", onClick)
      document.removeEventListener("keydown", onKey)
    }
  }, [])

  const renderLink = ({ label, url, icon }: NavLink, prefix?: string) => {
    const Icon = navIcons[icon]
    return (
      <Link
        key={url}
        href={url}
        aria-current={url === activeUrl ? "page" : undefined}
        className={linkClass(url === activeUrl)}
      >
        <Icon className="size-5 shrink-0" aria-hidden="true" />
        {prefix ? `${prefix} - ${label}` : label}
      </Link>
    )
  }

  return (
    <div ref={navRef}>
      <button
        type="button"
        aria-label="Menu"
        aria-expanded={mobileOpen}
        aria-controls="main-nav-links"
        onClick={() => setMobileOpen(!mobileOpen)}
        className="cursor-pointer rounded-xl p-1.5 hover:bg-(--background-secondary) lg:hidden"
      >
        {mobileOpen ? (
          <XMarkIcon className="size-6" aria-hidden="true" />
        ) : (
          <Bars3Icon className="size-6" aria-hidden="true" />
        )}
      </button>
      <ul
        id="main-nav-links"
        className={`${mobileOpen ? "flex" : "hidden"} absolute inset-x-0 top-full flex-col gap-1 border-b border-gray-200 bg-white p-4 shadow-md lg:static lg:flex lg:flex-row lg:flex-wrap lg:items-center lg:justify-center lg:gap-2 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none`}
      >
        {groups.map((group) => {
          if (group.links.length === 1) {
            return (
              <li key={group.label}>
                {/* No prefix when the link has the name of its group ("Settings") */}
                {renderLink(
                  group.links[0],
                  group.links[0].label === group.label
                    ? undefined
                    : group.label,
                )}
              </li>
            )
          }

          const isOpen = openGroup === group.label
          const hasActive = group.links.some((link) => link.url === activeUrl)
          return (
            <li key={group.label} className="relative">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="true"
                onClick={() => setOpenGroup(isOpen ? null : group.label)}
                className={`${linkClass(false)} cursor-pointer ${hasActive ? "bg-(--background-secondary)" : ""}`}
              >
                {group.label}
                <ChevronDownIcon
                  className={`size-4 shrink-0 ${isOpen ? "rotate-180" : ""}`}
                  aria-hidden="true"
                />
              </button>
              {isOpen && (
                <ul className="mt-1 flex flex-col gap-1 pl-4 lg:absolute lg:left-0 lg:top-full lg:z-50 lg:min-w-56 lg:rounded-xl lg:border lg:border-gray-200 lg:bg-white lg:p-2 lg:shadow-md">
                  {group.links.map((link) => (
                    <li key={link.url}>{renderLink(link)}</li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
