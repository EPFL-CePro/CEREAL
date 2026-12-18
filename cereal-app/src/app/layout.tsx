import { Geist, JetBrains_Mono } from "next/font/google"
import "rsuite/dist/rsuite-no-reset.min.css"
import "@/styles/globals.css"
import { connection } from "next/server"

import { CustomProvider } from "rsuite"
import { Toaster } from "sonner"

import { Footer } from "@/components/layout/Footer"
import { ImpersonationBanner } from "@/components/layout/ImpersonationBanner"
import { MainNavBar } from "@/components/layout/MainNavBar"
import { OutdatedActionHandler } from "@/components/layout/OutdatedActionHandler"
import { ConfirmProvider } from "@/components/ui/ConfirmProvider"

import type { Metadata } from "next"

const ENV_BRANDING = {
  development: { title: "CEREAL DEV", icon: "/favicon-dev.svg" },
  test: { title: "CEREAL TEST", icon: "/favicon-test.svg" },
  prod: { title: "CEREAL", icon: "/favicon.svg" },
} as const

export async function generateMetadata(): Promise<Metadata> {
  await connection() // read the env at request time, not at build time
  const branding =
    ENV_BRANDING[process.env.CEREAL_ENV as keyof typeof ENV_BRANDING] ??
    ENV_BRANDING.prod

  return {
    title: { default: branding.title, template: `%s` },
    description:
      "CEREAL (CePro Examens Regroupement Encadrement Administration Logistique), a tool for everything that concerns managing exams at CePro @EPFL.",
    icons: { icon: branding.icon },
  }
}

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
})

const jetBrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
})

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body
        className={`${geistSans.variable} ${jetBrainsMono.variable} flex min-h-dvh flex-col antialiased`}
      >
        <Toaster position="top-center" richColors />
        <ImpersonationBanner />
        <MainNavBar />
        <ConfirmProvider>
          {/* Inside ConfirmProvider: it uses useConfirm */}
          <OutdatedActionHandler />
          <CustomProvider>{children}</CustomProvider>
        </ConfirmProvider>
        <Footer />
      </body>
    </html>
  )
}
