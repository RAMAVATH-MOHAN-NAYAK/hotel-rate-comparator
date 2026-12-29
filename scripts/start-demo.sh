#!/usr/bin/env bash
# A disposable, single-host demo. For production, provision a proper Temporal service.
set -Eeuo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
TEMPORAL_CLI="${TEMPORAL_CLI_PATH:-temporal}"
export TEMPORAL_ADDRESS="127.0.0.1:${TEMPORAL_PORT:-7233}"
export TEMPORAL_NAMESPACE=default
export SUPPLIER_PORT="${SUPPLIER_PORT:-3002}"
export SUPPLIER_BASE_URL="http://127.0.0.1:${SUPPLIER_PORT}"
export PORT="${PORT:-3001}"
pids=()
cleanup() {
  trap - EXIT INT TERM
  for pid in "${pids[@]}"; do kill -TERM "$pid" 2>/dev/null || true; done
  for pid in "${pids[@]}"; do wait "$pid" 2>/dev/null || true; done
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM
"$TEMPORAL_CLI" server start-dev --ip 127.0.0.1 --port "${TEMPORAL_PORT:-7233}" --headless --log-level warn &
pids+=("$!")
ready=false
for _ in $(seq 1 40); do
  if "$TEMPORAL_CLI" operator cluster health --address "$TEMPORAL_ADDRESS" >/dev/null 2>&1; then ready=true; break; fi
  if ! kill -0 "${pids[0]}" 2>/dev/null; then echo "Temporal exited during startup"; exit 1; fi
  sleep 1
done
if [[ "$ready" != true ]]; then echo "Temporal did not become healthy"; exit 1; fi
node dist-server/server/supplier-server.js & pids+=("$!")
node dist-server/temporal/worker.js & pids+=("$!")
node dist-server/server/api.js & pids+=("$!")
wait -n "${pids[@]}"
