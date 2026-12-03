import { version } from "./package.json"

import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  deploymentId: `v${version}`,
  env: {
    APP_VERSION: version,
  },
  experimental: {
    proxyClientMaxBodySize: "200mb",
  },
}

export default nextConfig
