#!/usr/bin/env bash
set -euo pipefail

if [[ "${EUID}" -ne 0 ]]; then
  echo "Run this script with sudo on the Ubuntu WSL exam host." >&2
  exit 1
fi

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
APP_DIR="/opt/herdhub"
DATA_DIR="/var/lib/herdhub"
ENV_DIR="/etc/herdhub"
ENV_FILE="$ENV_DIR/herdhub.env"
SOURCE_DB="$DATA_DIR/herdhub-source.sqlite"
UNIT_FILE="/etc/systemd/system/herdhub.service"
DATABASE_URL="postgresql:///herdhub?host=/var/run/postgresql"

for command in node runuser psql createdb systemctl curl ss; do
  if ! command -v "$command" >/dev/null 2>&1; then
    echo "Required command is missing: $command" >&2
    exit 1
  fi
done

if ! systemctl is-active --quiet postgresql; then
  echo "PostgreSQL must be active before installing HerdHub." >&2
  exit 1
fi
if ! pg_isready >/dev/null; then
  echo "PostgreSQL is not accepting local connections." >&2
  exit 1
fi
if ss -ltnH 'sport = :3000' | grep -q .; then
  echo "Port 3000 is already in use; stop its process before installing HerdHub." >&2
  exit 1
fi
if ! id herdhub-svc >/dev/null 2>&1 || ! getent group herdhub >/dev/null; then
  echo "Run provision-users.sh before installing the HerdHub service." >&2
  exit 1
fi
if [[ ! -r "$PROJECT_ROOT/server/dairy-pro.db" ]]; then
  echo "The existing HerdHub SQLite database is missing or unreadable." >&2
  exit 1
fi

for path in "$APP_DIR" "$ENV_FILE" "$SOURCE_DB" "$UNIT_FILE"; do
  if [[ -e "$path" || -L "$path" ]]; then
    echo "Refusing to overwrite existing path: $path" >&2
    exit 1
  fi
done

role_exists="$(runuser -u postgres -- psql --no-psqlrc --tuples-only --no-align --set=ON_ERROR_STOP=1 --command \
  "SELECT 1 FROM pg_roles WHERE rolname = 'herdhub-svc'")"
if [[ -n "$role_exists" ]]; then
  echo "PostgreSQL role herdhub-svc already exists; refusing to alter it." >&2
  exit 1
fi
database_exists="$(runuser -u postgres -- psql --no-psqlrc --tuples-only --no-align --set=ON_ERROR_STOP=1 --command \
  "SELECT 1 FROM pg_database WHERE datname = 'herdhub'")"
if [[ -n "$database_exists" ]]; then
  echo "PostgreSQL database herdhub already exists; refusing to alter it." >&2
  exit 1
fi

runuser -u postgres -- psql --no-psqlrc --set=ON_ERROR_STOP=1 --command \
  'CREATE ROLE "herdhub-svc" LOGIN'
runuser -u postgres -- createdb --owner=herdhub-svc --encoding=UTF8 herdhub

install -d --owner root --group herdhub --mode 0750 "$APP_DIR"
cp -a "$PROJECT_ROOT/server" "$PROJECT_ROOT/views" "$PROJECT_ROOT/public" \
  "$PROJECT_ROOT/node_modules" "$APP_DIR/"
cp -a "$PROJECT_ROOT/package.json" "$APP_DIR/"
if [[ -f "$PROJECT_ROOT/package-lock.json" ]]; then
  cp -a "$PROJECT_ROOT/package-lock.json" "$APP_DIR/"
fi
chown -R root:herdhub "$APP_DIR"
chmod -R u=rwX,g=rX,o= "$APP_DIR"

install --owner root --group herdhub --mode 0640 \
  "$PROJECT_ROOT/server/dairy-pro.db" "$SOURCE_DB"

install -d --owner root --group herdhub --mode 0750 "$ENV_DIR"
printf 'NODE_ENV=production\nHOST=127.0.0.1\nPORT=3000\nDATABASE_URL=%s\n' "$DATABASE_URL" > "$ENV_FILE"
chown root:herdhub "$ENV_FILE"
chmod 0640 "$ENV_FILE"

runuser -u herdhub-svc -- env \
  DATABASE_URL="$DATABASE_URL" \
  SQLITE_DB_PATH="$SOURCE_DB" \
  /usr/bin/node "$APP_DIR/server/migrate-sqlite-to-postgres.js"

install --owner root --group root --mode 0644 \
  "$PROJECT_ROOT/ops/systemd/herdhub.service" "$UNIT_FILE"
systemctl daemon-reload
systemctl enable --now herdhub.service

for attempt in {1..15}; do
  if curl --fail --silent --show-error --max-time 2 http://127.0.0.1:3000/healthz; then
    printf '\n'
    break
  fi
  if [[ "$attempt" -eq 15 ]]; then
    echo "HerdHub did not become healthy; inspect: journalctl -u herdhub.service" >&2
    exit 1
  fi
  sleep 2
done

printf '\nService status:\n'
systemctl status herdhub.service --no-pager
printf '\nListening socket:\n'
ss -ltnp 'sport = :3000'
printf '\nProtected configuration:\n'
stat --format='%A %a %U:%G %n' "$ENV_DIR" "$ENV_FILE" "$SOURCE_DB"
