ARG NODE_VERSION

# Shared: Node, system tools the app calls
FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
RUN apk add --no-cache unzip samba-client
ENV NEXT_TELEMETRY_DISABLED=1

# pnpm for dev and build only, kept out of prod
# pnpm switches itself to the version pinned in the lockfile
FROM base AS pnpm-base
RUN npm install -g pnpm@12

# Dev: source and node_modules come from compose volumes
FROM pnpm-base AS dev
RUN apk add --no-cache bash git curl procps
EXPOSE 3000 9229

# Deps: download every package listed in the lockfile (and the pinned pnpm)
# into the store. Only reruns when pnpm-lock.yaml or pnpm-workspace.yaml change.
FROM pnpm-base AS deps
COPY ./cereal-app/pnpm-lock.yaml ./cereal-app/pnpm-workspace.yaml ./
RUN pnpm fetch

# Build: all dependencies (dev included) + source
# --offline links packages from the store fetched above, no downloads
FROM deps AS build
COPY ./cereal-app .
RUN pnpm install --offline --frozen-lockfile
RUN pnpm generate && pnpm build && rm -rf .next/cache

# Production dependencies only (prisma CLI included, for cereal-migrate)
FROM deps AS prod-deps
COPY ./cereal-app/package.json ./
# prune: pnpm fetch put every package (dev included) in node_modules/.pnpm
RUN pnpm install --offline --frozen-lockfile --prod && pnpm prune --prod --offline

# Production image: only what's needed to run
FROM base AS prod
ENV NODE_ENV=production
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/package.json /app/next.config.* /app/prisma.config.ts ./
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
# TODO - Save it in scripts folder ?
COPY --from=build /app/scripts/scans-monitor.js ./scans-monitor.js
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]