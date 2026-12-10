ARG NODE_VERSION

# Shared: Node, system tools the app calls, pnpm
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
RUN apk add --no-cache unzip samba-client
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1
RUN npm install -g corepack && corepack enable

# Dev: source and node_modules come from compose volumes
FROM base AS dev
RUN apk add --no-cache bash git curl procps
EXPOSE 3000 9229

# Build: all dependencies (dev included) + source
FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm generate && pnpm build && rm -rf .next/cache

# Production dependencies only (prisma CLI included, for cereal-migrate)
FROM base AS prod-deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY prisma ./prisma
RUN pnpm install --frozen-lockfile --prod && pnpm generate

# Production image: only what's needed to run
FROM base AS prod
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/next.config.* /app/prisma.config.ts ./
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY --from=build /app/scans_monitor.js ./
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]