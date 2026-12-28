# syntax=docker/dockerfile:1

# ---------- build: install everything, build client + server ----------
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY loadtest/package.json loadtest/
COPY e2e/package.json e2e/
RUN npm ci --no-audit --no-fund
COPY server server
COPY client client
RUN npm run build --workspace client && npm run build --workspace server

# ---------- runtime: server production deps + built assets only ----------
FROM node:24-alpine AS runtime
ENV NODE_ENV=production
# su-exec: drop from root to `node` after preparing the data directory (see entrypoint).
RUN apk add --no-cache su-exec
WORKDIR /app
COPY package.json package-lock.json ./
COPY server/package.json server/
COPY client/package.json client/
COPY loadtest/package.json loadtest/
COPY e2e/package.json e2e/
RUN npm ci --omit=dev --workspace server --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/server/dist server/dist
COPY --from=build /app/client/dist client/dist
COPY deploy/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
# Strip CRLF in case the repo was checked out on Windows with autocrlf, then make it executable.
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && chmod +x /usr/local/bin/docker-entrypoint.sh \
 && mkdir -p /data && chown node:node /data
ENV CLIENT_DIST=/app/client/dist \
    PORT=4000
WORKDIR /app/server
EXPOSE 4000
HEALTHCHECK --interval=10s --timeout=3s --start-period=15s CMD wget -qO- http://127.0.0.1:${PORT}/api/health || exit 1
ENTRYPOINT ["docker-entrypoint.sh"]
# --liftoff-only: compile WebAssembly (embedded Postgres) with V8's baseline compiler only. Cuts the
# startup memory peak from ~0.7-1 GB to ~130 MB when restarting on existing data, so the image fits
# small instances. No effect when DATABASE_URL points at a real Postgres.
CMD ["node", "--liftoff-only", "dist/index.js"]
