# Build stage
FROM --platform=$BUILDPLATFORM node:24.22.2-alpine AS builder

COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun

# Install build dependencies in a single layer
RUN apk add --no-cache 'python3>=3.12' 'make>=4.4' 'g++>=13.2'

WORKDIR /app

# Copy only package files first for better caching
COPY package.json bun.lock vite.config.ts ./
COPY patches ./patches
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/email/package.json ./packages/email/
COPY packages/libs/package.json ./packages/libs/
COPY packages/permissions/package.json ./packages/permissions/
COPY packages/importers/package.json ./packages/importers/
COPY packages/mcp/package.json ./packages/mcp/
COPY packages/plugin-sdk/package.json ./packages/plugin-sdk/
COPY packages/plugin-sdk/bin ./packages/plugin-sdk/bin
COPY packages/plugin-loader/package.json ./packages/plugin-loader/
COPY packages/cli/package.json ./packages/cli/
COPY plugins/gantt/package.json ./plugins/gantt/
COPY plugins/mermaid/package.json ./plugins/mermaid/
COPY apps/api/package.json ./apps/api/

# Install dependencies
RUN bun install --frozen-lockfile

# Copy source files
COPY packages/typescript-config ./packages/typescript-config
COPY packages/email ./packages/email
COPY packages/libs ./packages/libs
COPY packages/permissions ./packages/permissions
COPY packages/importers ./packages/importers
COPY packages/mcp ./packages/mcp
COPY packages/plugin-sdk ./packages/plugin-sdk
COPY packages/plugin-loader ./packages/plugin-loader
COPY packages/cli ./packages/cli
COPY plugins/gantt ./plugins/gantt
COPY plugins/mermaid ./plugins/mermaid
COPY i18n ./i18n
COPY apps/api ./apps/api

# Build email package first
WORKDIR /app/packages/email
RUN bun run build

# Build permissions package
WORKDIR /app/packages/permissions
RUN bun run build

# Build importers package
WORKDIR /app/packages/importers
RUN bun run build

WORKDIR /app/packages/plugin-sdk
RUN bun run build

WORKDIR /app/plugins/gantt
RUN bun run build

WORKDIR /app/plugins/mermaid
RUN bun run build

WORKDIR /app/packages/cli
RUN bun run build

# Fix TypeScript config and build API
WORKDIR /app/apps/api
RUN sed -i 's/"extends": "@kaneo\/typescript-config\/base.json"/"extends": "..\/..\/packages\/typescript-config\/base.json"/g' /app/apps/api/tsconfig.json && \
  bun run build

# Production dependencies stage - runs on the BUILD platform (native, no QEMU emulation).
# All API runtime deps are pure JavaScript (bcrypt was replaced with bcryptjs), so the
# resulting node_modules is architecture-independent and safe to copy into the arm64 runtime.
FROM --platform=$BUILDPLATFORM node:24.22.2-alpine AS prod-deps

COPY --from=oven/bun:1-alpine /usr/local/bin/bun /usr/local/bin/bun

WORKDIR /app

COPY package.json bun.lock vite.config.ts ./
COPY patches ./patches
COPY packages/typescript-config/package.json ./packages/typescript-config/
COPY packages/libs/package.json ./packages/libs/
COPY packages/email/package.json ./packages/email/
COPY packages/permissions/package.json ./packages/permissions/
COPY packages/importers/package.json ./packages/importers/
COPY packages/mcp/package.json ./packages/mcp/
COPY packages/plugin-sdk/package.json ./packages/plugin-sdk/
COPY packages/plugin-loader/package.json ./packages/plugin-loader/
COPY plugins/gantt/package.json ./plugins/gantt/
COPY plugins/mermaid/package.json ./plugins/mermaid/
COPY apps/api/package.json ./apps/api/

RUN sed -i 's/"prepare": "bun --bun husky"/"prepare": ""/g' package.json && \
  HUSKY=0 NODE_ENV=production bun install --production --frozen-lockfile --omit=optional

# Production stage - use specific version tag without SHA256
FROM node:24.22.2-alpine AS runtime

# Set up user in a single layer
RUN addgroup -g 1001 appuser && \
  adduser -u 1001 -G appuser -D appuser && \
  mkdir -p /app/apps/api/data && \
  chown -R appuser:appuser /app

WORKDIR /app
ENV NODE_ENV=production

# Production node_modules built natively on the build platform (pure JS, arch-independent)
COPY --from=prod-deps --chown=appuser:appuser /app ./

# Built application and workspace packages
COPY --from=builder --chown=appuser:appuser /app/apps/api/dist ./apps/api/dist
COPY --from=builder --chown=appuser:appuser /app/apps/api/drizzle ./apps/api/drizzle
COPY --from=builder --chown=appuser:appuser /app/packages/email ./packages/email
COPY --from=builder --chown=appuser:appuser /app/packages/permissions ./packages/permissions
COPY --from=builder --chown=appuser:appuser /app/packages/importers/dist ./packages/importers/dist
COPY --from=builder --chown=appuser:appuser /app/packages/mcp/dist ./packages/mcp/dist
COPY --from=builder --chown=appuser:appuser /app/packages/plugin-sdk/dist ./packages/plugin-sdk/dist
COPY --from=builder --chown=appuser:appuser /app/plugins/gantt/dist ./plugins/gantt/dist
COPY --from=builder --chown=appuser:appuser /app/plugins/mermaid/dist ./plugins/mermaid/dist
COPY --from=builder --chown=appuser:appuser /app/packages/plugin-loader/dist ./packages/plugin-loader/dist
COPY --from=builder --chown=appuser:appuser /app/packages/cli/dist ./packages/cli/dist

# Fail the build early if the runtime dependency layout is broken on the target architecture
WORKDIR /app/apps/api
RUN node -e "const fs=require('fs');for(const m of ['bcryptjs','hono','pg','drizzle-orm','better-auth','ioredis','valibot','octokit','@modelcontextprotocol/sdk']){fs.accessSync('node_modules/'+m+'/package.json')}for(const m of ['email','permissions','importers','plugin-sdk','plugin-loader','gantt','mermaid']){fs.accessSync('node_modules/@kaneo/'+m+'/dist/index.js')}fs.accessSync('node_modules/@kaneo/gantt/dist/web/index.js');fs.accessSync('node_modules/@kaneo/mermaid/dist/web/index.js');fs.accessSync('/app/packages/cli/dist/kaneo.mjs')" && \
  node -e "require.resolve('semver')" && \
  node --input-type=module -e "import { registerTools } from '@kaneo/mcp/tools'; if (typeof registerTools !== 'function') process.exit(1)"
WORKDIR /app

COPY --chown=appuser:appuser deploy/kaneo-cli.sh /usr/local/bin/kaneo
RUN chmod +x /usr/local/bin/kaneo

# Switch to non-root user
USER appuser
WORKDIR /app/apps/api
EXPOSE 1337

# Add health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
  CMD wget -Y off --no-verbose --tries=1 --spider http://127.0.0.1:1337/api/health || exit 1

CMD ["node", "--enable-source-maps", "dist/index.js"]
