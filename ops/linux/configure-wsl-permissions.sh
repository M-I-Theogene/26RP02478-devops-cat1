#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo on the Ubuntu WSL exam host." >&2
  exit 1
fi

DATA_DIR="/var/lib/herdhub"
CONFIG_FILE="$DATA_DIR/app.env.example"
LOG_FILE="$DATA_DIR/app.log"

if ! id herdhub-svc >/dev/null 2>&1 || ! getent group herdhub >/dev/null; then
  echo "HerdHub service user and group must exist before setting file permissions." >&2
  exit 1
fi

if [[ ! -d "$DATA_DIR" || -L "$DATA_DIR" ]]; then
  echo "Expected a real directory at $DATA_DIR; refusing to write elsewhere." >&2
  exit 1
fi

if [[ -e "$CONFIG_FILE" || -L "$CONFIG_FILE" || -e "$LOG_FILE" || -L "$LOG_FILE" ]]; then
  echo "Refusing to overwrite existing HerdHub lab files in $DATA_DIR." >&2
  exit 1
fi

umask 077
printf 'HERDHUB_ENV=exam-lab\n' > "$CONFIG_FILE"
: > "$LOG_FILE"
chown herdhub-svc:herdhub "$CONFIG_FILE" "$LOG_FILE"
chmod 0640 "$CONFIG_FILE" "$LOG_FILE"

printf 'HerdHub configuration and log permissions:\n'
stat --format='%A %a %U:%G %n' "$CONFIG_FILE" "$LOG_FILE"

runuser -u herdhub-svc -- test -r "$CONFIG_FILE"
runuser -u herdhub-svc -- test -w "$LOG_FILE"
echo "Service account can read the example config and write the log."

if runuser -u "${SUDO_USER:?Run this script through sudo}" -- test -r "$CONFIG_FILE"; then
  echo "Error: operator can read the service-owned example config." >&2
  exit 1
fi
echo "Operator cannot read the service-owned example config."
