#!/bin/sh
# Container entrypoint: make the embedded-database directory writable, then run the server as the
# unprivileged `node` user.
#
# Hosting platforms differ: some mount a persistent volume owned by root (Fly.io, Railway), some
# have no volume at all so the directory doesn't exist (Render free tier), and docker-compose named
# volumes inherit the image's ownership. Starting as root just long enough to fix ownership covers
# all of them; the Node process itself never runs as root.
set -e

if [ "$(id -u)" = "0" ]; then
  case "${PGLITE_DIR:-}" in
    "" | memory://*) ;;
    *)
      mkdir -p "$PGLITE_DIR"
      chown -R node:node "$PGLITE_DIR"
      ;;
  esac
  exec su-exec node "$@"
fi

# Already non-root (e.g. Kubernetes runAsNonRoot): run as-is.
exec "$@"
