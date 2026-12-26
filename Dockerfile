# The production image. See "Production" in README.md for how to run it.

FROM node:24.24.0-slim AS base

FROM base AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
# The commit shown in the footer. There is no `.git` here to read it from.
ARG VITE_COMMIT_SHA
RUN pnpm build

FROM base
WORKDIR /app
ENV NODE_ENV=production
# `package.json` marks the files as ES modules. There is no `node_modules`,
# because the build bundles every dependency.
COPY package.json ./
COPY drizzle ./drizzle
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/serve.js"]
