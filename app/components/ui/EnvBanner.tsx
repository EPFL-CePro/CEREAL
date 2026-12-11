import "server-only"
import Link from "next/link"
import { connection } from "next/server"

import CerealLogo from "@/app/components/ui/CerealLogo"

const ENVS = {
  development: {
    src: "/cereal-dev.svg",
    alt: "Cereal - development environment",
  },
  test: { src: "/cereal-test.svg", alt: "Cereal - test environment" },
  production: { src: "/cereal.svg", alt: "Cereal" },
} as const

type CerealEnv = keyof typeof ENVS

export default async function EnvBanner() {
  await connection() // read the env at request time, not at build time

  const env = ENVS[process.env.CEREAL_ENV as CerealEnv]
  if (!env) return null

  return (
    <Link
      href="/"
      className="shrink-0 rounded focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      <CerealLogo className="h-6 w-auto" />
    </Link>
  )
}
