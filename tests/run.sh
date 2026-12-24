#!/bin/sh
# 手元の一式を起動する。要る物: PostgreSQL（DB_URL）、deno、node
cd "$(dirname "$0")/.."
export STORAGE_KEY=test-storage-key
node tests/storage-mock.mjs & 
SUPABASE_DB_URL="$DB_URL" SUPABASE_URL=http://127.0.0.1:9001 SUPABASE_SERVICE_ROLE_KEY=$STORAGE_KEY PASS_PEPPER=test-pepper SITE_ORIGIN=http://localhost:8200 SETUP_KEY=test-setup-key-0123 \
  "${DENO:-deno}" run --allow-net --allow-env --allow-read supabase/functions/api/index.ts &
node tests/dev.mjs &
wait
