# syntax=docker/dockerfile:1

# ---- dependencies (also runs `prisma generate` through the postinstall script) ----
FROM oven/bun:1 AS deps
WORKDIR /app
ARG DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV HUSKY=0
COPY package.json bun.lock* prisma.config.ts ./
COPY prisma ./prisma
RUN bun install --frozen-lockfile

# ---- production build ----
FROM deps AS build
ARG DATABASE_URL=postgresql://build:build@localhost:5432/build
ENV NEXT_TELEMETRY_DISABLED=1 DOCKER_BUILD=1
COPY . .
RUN mkdir -p public && bun run build

# ---- one-off tools: migrations and the first-teacher script (full dependencies, no build) ----
FROM deps AS tools
COPY . .
CMD ["bunx", "prisma", "migrate", "deploy"]

# ---- runtime: small Node image with Chromium for the PDF reports ----
FROM node:22-bookworm-slim AS runner
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME=0.0.0.0 \
    CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium \
    CHROMIUM_CONTAINER=1
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium fonts-liberation fonts-noto-core openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
RUN groupadd --system --gid 1001 app \
    && useradd --system --uid 1001 --gid app --create-home app \
    && mkdir -p /app/.private-storage \
    && chown app:app /app/.private-storage
COPY --from=build --chown=app:app /app/.next/standalone ./
COPY --from=build --chown=app:app /app/.next/static ./.next/static
COPY --from=build --chown=app:app /app/public ./public
USER app
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]