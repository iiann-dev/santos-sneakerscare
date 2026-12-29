#!/usr/bin/env bash
# Start the Remotion Studio bound to loopback only: reachable from this machine,
# invisible to the LAN and to Tailscale. See scripts/force-loopback.cjs for why.
#
#   bash scripts/studio-local.sh              # port 3100
#   bash scripts/studio-local.sh --port=3000
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$HERE/.."

PORT="3100"
for arg in "$@"; do
  case "$arg" in
    --port=*) PORT="${arg#--port=}" ;;
  esac
done

export NODE_OPTIONS="--require ${HERE}/force-loopback.cjs${NODE_OPTIONS:+ $NODE_OPTIONS}"
echo "studio-local: binding to 127.0.0.1:${PORT} only (NODE_OPTIONS set)"
exec npx remotion studio src/index.ts --port="$PORT" --no-open
