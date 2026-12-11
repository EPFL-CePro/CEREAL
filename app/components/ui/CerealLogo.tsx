import "server-only"
import Image from "next/image"
import { connection } from "next/server"

const LOGOS = {
  development: {
    src: "/cereal-dev.svg",
    alt: "Cereal - development environment",
  },
  test: { src: "/cereal-test.svg", alt: "Cereal - test environment" },
  production: { src: "/cereal.svg", alt: "Cereal" },
} as const

export default async function CerealLogo({
  className,
  priority,
}: {
  className?: string
  priority?: boolean
}) {
  await connection() // read the env at request time, not at build time

  const logo =
    LOGOS[process.env.CEREAL_ENV as keyof typeof LOGOS] ?? LOGOS.production

  return (
    <Image
      src={logo.src}
      alt={logo.alt}
      width={120}
      height={32}
      priority={priority}
      className={className}
    />
  )
}
