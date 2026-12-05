# syntax=docker/dockerfile:1
# Build stage
FROM --platform=$BUILDPLATFORM node:24.22.2-alpine AS builder

COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun

# Sentry org/project are public identifiers (not secrets). The auth token
# is the only real secret; it is mounted via `--mount=type=secret` during
# the bun run build step so it never lands in any layer or image metadata.
ARG SENTRY_ORG
ARG SENTRY_PROJECT
ENV SENTRY_ORG=$SENTRY_ORG
ENV SENTRY_PROJECT=$SENTRY_PROJECT

# Install build dependencies in a single layer
RUN apk add --no-cache 'python3>=3.12' 'make>=4.4' 'g++>=13.2'

WORKDIR /app

# Copy package files first for better layer caching
COPY bun.lock package.json vite.config.ts ./
COPY patches ./patches
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/email/package.json ./packages/email/
COPY packages/libs/package.json ./packages/libs/
COPY packages/permissions/package.json ./packages/permissions/
COPY packages/importers/package.json ./packages/importers/
COPY packages/mcp/package.json ./packages/mcp/
COPY packages/plugin-sdk/package.json ./packages/plugin-sdk/
COPY packages/plugin-loader/package.json ./packages/plugin-loader/
COPY packages/cli/package.json ./packages/cli/
COPY plugins/gantt/package.json ./plugins/gantt/
COPY plugins/mermaid/package.json ./plugins/mermaid/
COPY apps/api/package.json ./apps/api/
COPY apps/web/package.json ./apps/web/
COPY packages/editor/package.json ./packages/editor/

# Install dependencies
RUN bun install --frozen-lockfile

# Copy only necessary source code
COPY packages/typescript-config ./packages/typescript-config
COPY packages/libs ./packages/libs
COPY packages/permissions ./packages/permissions
COPY packages/editor ./packages/editor
COPY packages/plugin-sdk ./packages/plugin-sdk
COPY i18n ./i18n
COPY apps/web ./apps/web

# Build the shared packages first
WORKDIR /app/packages/permissions
RUN bun run build

WORKDIR /app/packages/editor
RUN bun run build

WORKDIR /app/packages/plugin-sdk
RUN bun run build

# Build the application
WORKDIR /app/apps/web
# SENTRY_AUTH_TOKEN is optional: only mounted during container builds that
# need it (e.g., the publish workflows). Local or CI builds without the
# secret still succeed; the build just runs without it.
RUN --mount=type=secret,id=SENTRY_AUTH_TOKEN,required=false \
    if [ -f /run/secrets/SENTRY_AUTH_TOKEN ]; then export SENTRY_AUTH_TOKEN="$(cat /run/secrets/SENTRY_AUTH_TOKEN)"; fi; \
    bun run build && find dist -type f -name '*.map' -delete

# Production stage with specific version
FROM nginx:1.30.6-alpine AS runtime

# Only runtime storage needs write access, including for an arbitrary UID.
RUN addgroup -g 1001 appuser && \
  adduser -u 1001 -G appuser -D appuser && \
  mkdir -p /var/lib/kaneo && \
  chown appuser:root /var/lib/kaneo && \
  chmod 2775 /var/lib/kaneo

# Copy built files from builder stage
COPY --from=builder --chown=appuser:appuser /app/apps/web/dist /usr/share/nginx/html

# Copy nginx configuration and public runtime configuration renderer
COPY apps/web/nginx.main.conf /etc/nginx/nginx.conf
COPY --chown=appuser:appuser apps/web/nginx.conf /etc/nginx/conf.d/default.conf
RUN chown -R appuser:appuser /etc/nginx/conf.d

# Copy and set permissions for runtime storage and environment scripts.
# env.sh keeps sorting after numbered hooks so their exports reach it.
COPY --chown=appuser:appuser apps/web/runtime-storage.sh /docker-entrypoint.d/05-kaneo-runtime-storage.sh
COPY --chown=appuser:appuser apps/web/env.sh /docker-entrypoint.d/env.sh
COPY --chown=appuser:appuser apps/web/env.awk /docker-entrypoint.d/env.awk
RUN sed -i 's/\r$//' /docker-entrypoint.d/05-kaneo-runtime-storage.sh /docker-entrypoint.d/env.sh /docker-entrypoint.d/env.awk && \
  chmod +x /docker-entrypoint.d/05-kaneo-runtime-storage.sh /docker-entrypoint.d/env.sh

# Switch to non-root user
ENV TMPDIR=/var/lib/kaneo/tmp
ENV NGINX_ENVSUBST_OUTPUT_DIR=/var/lib/kaneo/nginx/conf.d
USER 1001:0
EXPOSE 5173

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:5173/"]

# Use exec form of CMD for proper signal handling
CMD ["nginx", "-g", "daemon off;"]
