#!/usr/bin/env bash
set -euo pipefail

health_url="${HERDHUB_HEALTH_URL:-http://127.0.0.1:3000/healthz}"

if [[ "$#" -gt 1 ]]; then
  echo "Usage: $0 [health-url]" >&2
  exit 2
fi

if [[ "$#" -eq 1 ]]; then
  health_url="$1"
fi

if [[ ! "$health_url" =~ ^https?:// ]]; then
  echo "Error: health URL must use http:// or https://" >&2
  exit 1
fi

if ! command -v curl >/dev/null 2>&1; then
  echo "Error: curl is required to check HerdHub availability" >&2
  exit 1
fi

if ! response="$(curl --fail --silent --show-error --max-time 5 "$health_url")"; then
  echo "Error: HerdHub health check failed at $health_url" >&2
  exit 1
fi

if [[ "$response" != *'"status":"ok"'* || "$response" != *'"database":"connected"'* ]]; then
  echo "Error: HerdHub returned an unhealthy response: $response" >&2
  exit 1
fi

printf 'HerdHub is healthy at %s\n' "$health_url"
printf 'Response: %s\n' "$response"
