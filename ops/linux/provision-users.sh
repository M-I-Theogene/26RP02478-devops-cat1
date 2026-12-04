#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script as root inside the disposable Linux lab." >&2
  exit 1
fi

OPERATOR_USER="${1:?Usage: $0 <operator-user>}"
OPERATOR_GROUP="herdhub-ops"
SERVICE_USER="herdhub-svc"
SERVICE_GROUP="herdhub"
DATA_DIR="/var/lib/herdhub"

if ! getent group "$OPERATOR_GROUP" >/dev/null; then
  groupadd "$OPERATOR_GROUP"
fi

if ! id "$OPERATOR_USER" >/dev/null 2>&1; then
  useradd --create-home --shell /bin/bash "$OPERATOR_USER"
fi
usermod --append --groups "$OPERATOR_GROUP" "$OPERATOR_USER"

if ! getent group "$SERVICE_GROUP" >/dev/null; then
  groupadd --system "$SERVICE_GROUP"
fi

if ! id "$SERVICE_USER" >/dev/null 2>&1; then
  useradd --system --gid "$SERVICE_GROUP" --home-dir "$DATA_DIR" \
    --no-create-home --shell /usr/sbin/nologin "$SERVICE_USER"
fi

install -d --owner "$SERVICE_USER" --group "$SERVICE_GROUP" --mode 0750 "$DATA_DIR"

printf 'Operator account:\n'
id "$OPERATOR_USER"
printf 'Operator group:\n'
getent group "$OPERATOR_GROUP"
printf 'Service account:\n'
id "$SERVICE_USER"
printf 'Service data directory:\n'
stat --format='%A %U:%G %n' "$DATA_DIR"
