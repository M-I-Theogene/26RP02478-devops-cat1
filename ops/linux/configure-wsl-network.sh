#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo on the Ubuntu WSL exam host." >&2
  exit 1
fi

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
SERVICE_FILE="/etc/herdhub/herdhub.env"
DEPLOYED_ENTRY="/opt/herdhub/server/index.js"
SOURCE_ENTRY="$PROJECT_ROOT/server/index.js"
TEMP_ENV=""

cleanup() {
  if [[ -n "$TEMP_ENV" && -e "$TEMP_ENV" ]]; then
    rm -- "$TEMP_ENV"
  fi
}
trap cleanup EXIT

if ! systemctl is-active --quiet herdhub.service; then
  echo "herdhub.service must be active before applying its network configuration." >&2
  exit 1
fi
if [[ ! -f "$SERVICE_FILE" || -L "$SERVICE_FILE" ]]; then
  echo "Expected a regular environment file at $SERVICE_FILE." >&2
  exit 1
fi
if [[ ! -f "$SOURCE_ENTRY" || ! -f "$DEPLOYED_ENTRY" ]]; then
  echo "HerdHub source or deployed entry point is missing." >&2
  exit 1
fi
if ! grep -q '^const HOST = process\.env\.HOST ' "$SOURCE_ENTRY"; then
  echo "Source entry point does not contain the expected configurable bind address." >&2
  exit 1
fi
if ! grep -q 'app\.listen(PORT, HOST' "$SOURCE_ENTRY"; then
  echo "Source entry point does not bind the server to the configured host." >&2
  exit 1
fi

TEMP_ENV="$(mktemp /etc/herdhub/.herdhub.env.XXXXXX)"
awk '
  BEGIN { found = 0 }
  /^HOST=/ {
    if (!found) print "HOST=127.0.0.1"
    found = 1
    next
  }
  { print }
  END {
    if (!found) print "HOST=127.0.0.1"
  }
' "$SERVICE_FILE" > "$TEMP_ENV"
chown root:herdhub "$TEMP_ENV"
chmod 0640 "$TEMP_ENV"

install --owner root --group herdhub --mode 0640 "$SOURCE_ENTRY" "$DEPLOYED_ENTRY"
mv -- "$TEMP_ENV" "$SERVICE_FILE"
TEMP_ENV=""
systemctl restart herdhub.service

for attempt in {1..15}; do
  if curl --fail --silent --max-time 2 http://127.0.0.1:3000/healthz >/dev/null 2>&1; then
    break
  fi
  if [[ "$attempt" -eq 15 ]]; then
    echo "HerdHub did not become healthy after the restart; inspect journalctl." >&2
    exit 1
  fi
  sleep 2
done

listeners="$(ss -ltnH 'sport = :3000')"
if [[ "$(printf '%s\n' "$listeners" | wc -l)" -ne 1 || "$listeners" != *'127.0.0.1:3000'* ]]; then
  printf 'Expected exactly one loopback-only listener, found:\n%s\n' "$listeners" >&2
  exit 1
fi

printf 'HerdHub network configuration:\n'
printf 'Hostname: %s\n' "$(hostname)"
ip -brief address
printf '%s\n' "$listeners"
printf 'Health response: '
curl --fail --silent --show-error http://127.0.0.1:3000/healthz
printf '\n'
printf 'Environment file: '
stat --format='%A %a %U:%G %n' "$SERVICE_FILE"
