import Link from "next/link"

import CerealLogo from "@/app/components/ui/CerealLogo"
import { adminNavGroups } from "@/app/lib/navigation/admin-navigation"
import { filterNavGroups, type NavGroup } from "@/app/lib/navigation/navigation"
import { auth } from "@/auth"

import { NavLinks } from "./NavLinks"

import type { AccessUser } from "@/app/lib/auth/route-access"

// At the moment we only have admin menu
function getNavGroups(user: AccessUser): NavGroup[] {
  if (user.isAdmin) return adminNavGroups
  return []
}

export async function MainNavBar() {
  const session = await auth()
  if (!session?.user) return null

  const groups = filterNavGroups(getNavGroups(session.user), session.user)
  if (groups.length === 0) return null

  return (
    <nav
      aria-label="Main navigation"
      className="relative z-50 flex w-full items-center justify-between border-b border-gray-200 px-6 sm:px-12 py-2 lg:grid lg:grid-cols-[1fr_auto_1fr]"
    >
      <div className="justify-self-start">
        <Link
          href="/"
          className="shrink-0 rounded focus-visible:outline-2 focus-visible:outline-offset-2"
        >
          <CerealLogo className="h-6 w-auto" />
        </Link>
      </div>
      <NavLinks groups={groups} />
    </nav>
  )
}
