# Build context is the repo root: docker build -f apps/web/Dockerfile .
FROM docker.io/oven/bun:1.5 AS install
WORKDIR /repo
COPY package.json bun.lock ./
COPY apps/web/package.json apps/web/
COPY apps/desktop/package.json apps/desktop/
COPY apps/desktop/e2e/package.json apps/desktop/e2e/
RUN bun install --frozen-lockfile --filter @turnier-tt/web

FROM install AS build
ENV NEXT_TELEMETRY_DISABLED=1
COPY tsconfig.base.json ./
COPY apps/web apps/web
RUN bun run --cwd apps/web build

# One-shot schema update, run before the site starts on every deploy (deploy/docker-compose.yml).
FROM install AS migrate
COPY apps/web/drizzle.config.ts apps/web/
COPY apps/web/src/db apps/web/src/db
WORKDIR /repo/apps/web
CMD ["bun", "src/db/migrate.ts"]

FROM docker.io/oven/bun:1.5-slim AS release
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3005
COPY --from=build --chown=bun:bun /repo/apps/web/.next/standalone ./
COPY --from=build --chown=bun:bun /repo/apps/web/.next/static ./apps/web/.next/static
COPY --from=build --chown=bun:bun /repo/apps/web/public ./apps/web/public
USER bun
EXPOSE 3005
CMD ["bun", "apps/web/server.js"]
