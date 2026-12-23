#!/bin/sh
# 手元の一式を起動する。要る物: PostgreSQL（DB_URL）、deno、node
cd "$(dirname "$0")/.."
export PROXY_KEY=test-proxy-key STORAGE_KEY=test-storage-key API_URL=http://127.0.0.1:8000/api
node tests/storage-mock.mjs & 
SUPABASE_DB_URL="$DB_URL" SUPABASE_URL=http://127.0.0.1:9001 SUPABASE_SERVICE_ROLE_KEY=$STORAGE_KEY PASS_PEPPER=test-pepper SETUP_KEY=test-setup-key-0123 \
  "${DENO:-deno}" run --allow-net --allow-env --allow-read supabase/functions/api/index.ts &
node tests/dev.mjs &
wait
