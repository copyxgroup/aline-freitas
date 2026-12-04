#!/bin/sh
set -eu
: "${SUPABASE_URL:?Configure SUPABASE_URL}"
: "${SUPABASE_SERVICE_ROLE_KEY:?Configure SUPABASE_SERVICE_ROLE_KEY}"
: "${DASHBOARD_USER:?Configure DASHBOARD_USER}"
: "${DASHBOARD_PASSWORD:?Configure DASHBOARD_PASSWORD}"
: "${META_SYNC_SECRET_ALINE_FREITAS:?Configure a senha da sincronização}"
export DASHBOARD_LOCAL_PREVIEW=0
node server.mjs &
node_pid=$!
nginx -g 'daemon off;' &
nginx_pid=$!
trap 'kill "$node_pid" "$nginx_pid" 2>/dev/null || true' EXIT
trap 'exit 0' TERM INT
while kill -0 "$node_pid" 2>/dev/null && kill -0 "$nginx_pid" 2>/dev/null; do
  sleep 2
done
exit 1
