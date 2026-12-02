FROM node:24.22.3-alpine
WORKDIR /app

RUN apk add --no-cache unzip samba-client
RUN corepack enable

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
RUN pnpm generate
RUN pnpm build

ENV NODE_ENV=production

EXPOSE 3000
CMD ["node_modules/.bin/next", "start"]