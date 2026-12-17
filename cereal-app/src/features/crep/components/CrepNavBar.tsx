"use client"
import { type User } from "next-auth"

import { ExportButton } from "@/features/crep/components/export/ExportButton"

import { SignIn } from "../../../components/auth/SignInButton"
import { SignOut } from "../../../components/auth/SignOutButton"

interface NavBarProps {
  user: AppUser
}

interface AppUser extends User {
  isAdmin?: boolean
  sciper: string
}

export function CrepNavBar({ user }: NavBarProps) {
  const isDevMode = process.env.NODE_ENV === "development"
  return (
    <nav className="navbar">
      <div className="flex flex-wrap w-full justify-between items-center gap-2">
        <div>
          <h1 className="text-2xl font-bold">
            CREP
            {isDevMode ? (
              <span className="text-red-500 hover:animate-pulse">!DEV</span>
            ) : (
              ""
            )}{" "}
          </h1>
        </div>
        <div className="flex items-center flex-wrap gap-2">
          {user ? (
            <>
              <span className="mr-4">Welcome, {user.name} !</span>
              <div className="flex gap-2">
                <SignOut />
                <ExportButton user={user} />
              </div>
            </>
          ) : (
            <SignIn />
          )}
        </div>
      </div>
    </nav>
  )
}
