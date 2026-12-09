ARG NODE_VERSION

FROM node:${NODE_VERSION}-alpine AS base
WORKDIR /app
RUN apk add --no-cache unzip samba-client
ENV COREPACK_ENABLE_DOWNLOAD_PROMPT=0
RUN npm install -g corepack && corepack enable

# Dev: source and node_modules come from compose volumes
FROM base AS dev
RUN apk add --no-cache bash git curl procps
EXPOSE 3000 9229

FROM base AS prod
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm generate
RUN pnpm build
ENV NODE_ENV=production
EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]