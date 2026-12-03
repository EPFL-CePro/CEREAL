import { version } from "./package.json"

import type { NextConfig } from "next"

const nextConfig: NextConfig = {
  env: {
    APP_VERSION: version,
  },
  experimental: {
    proxyClientMaxBodySize: "200mb",
  },
}

export default nextConfig
