set -eu
export WRANGLER_SEND_METRICS=false
tmp=$(mktemp -d)
bin=node_modules/.bin/wrangler
$bin d1 execute DB --local --persist-to "$tmp" --file drizzle/0000_match.sql >/dev/null
$bin dev --local --persist-to "$tmp" --port 8788 --inspector-port=9281 --var ADMIN_PASSWORD:test-admin-fixture --show-interactive-dev-session=false > "$tmp/dev.log" 2>&1 &
pid=$!
trap 'kill "$pid" || true' EXIT
for i in {1..60}; do curl -sf --noproxy '*' http://127.0.0.1:8788/api/health && break; sleep .2; done
node tests/worker.mjs || { tail "$tmp/dev.log"; exit 1; }
