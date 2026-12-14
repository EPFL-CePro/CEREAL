import { version } from "./package.json"

import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  // Only letters, digits, "-" and "_" are allowed: 4.0.1 -> v4-0-1
  deploymentId: `v${version.replaceAll(".", "-")}`,
  env: {
    APP_VERSION: version,
  },
  agentRules: false,
  experimental: {
    proxyClientMaxBodySize: "200mb",
    agentUpgrade: false,
  },
}

export default nextConfig
