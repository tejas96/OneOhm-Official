#!/usr/bin/env bash
# Runs ON the production VM, called by .github/workflows/deploy.yml over SSH:
#   /opt/oneohm/releases/<sha>/scripts/deploy.sh <sha>
# The release folder holds a copy of infrastructure/docker and infrastructure/scripts.
# Steps: back up the database, pull the new images, start them, check health.
# If anything fails, the previous release starts again (database migrations are not undone;
# the backup taken here is the way back for data).
set -euo pipefail

TAG="${1:?usage: deploy.sh <image tag>}"
ROOT=/opt/oneohm
RELEASE="$(cd "$(dirname "$0")/.." && pwd)"
export ONEOHM_ENV_FILE="$ROOT/.env"
export ONEOHM_IMAGE_PREFIX="${ONEOHM_IMAGE_PREFIX:-ghcr.io/tejas96/oneohm}"

compose() { # compose <release dir> <tag> <args...>
  local dir="$1" tag="$2"; shift 2
  ONEOHM_TAG="$tag" docker compose -f "$dir/docker/compose.production.yaml" --env-file "$ONEOHM_ENV_FILE" "$@"
}

healthy() { # healthy <release dir> <tag>
  local dir="$1" tag="$2" i
  for i in $(seq 1 40); do
    if compose "$dir" "$tag" exec -T web node -e "
      Promise.all([fetch('http://api:4200/v1/health/ready'), fetch('http://web:3200/')])
        .then(([a, w]) => process.exit(a.ok && w.status < 500 ? 0 : 1))
        .catch(() => process.exit(1))" 2>/dev/null; then
      for svc in worker temporal caddy; do
        [ "$(compose "$dir" "$tag" ps --status running -q "$svc" | wc -l)" -ge 1 ] || return 1
      done
      return 0
    fi
    sleep 5
  done
  return 1
}

# readlink -f prints a path even when the link is missing, so test the link first.
PREV_DIR=""; PREV_TAG=""
if [ -L "$ROOT/current" ] && [ -s "$ROOT/current-tag" ]; then
  PREV_DIR="$(readlink -f "$ROOT/current")"
  PREV_TAG="$(cat "$ROOT/current-tag")"
fi
echo "==> Deploying $TAG (previous: ${PREV_TAG:-none})"

# Back up whenever the database is already running (also before the first recorded release).
if [ "$(compose "$RELEASE" "$TAG" ps --status running -q postgres | wc -l)" -ge 1 ]; then
  echo "==> Backing up the database"
  (cd "$RELEASE/.." && COMPOSE_FILE="$RELEASE/docker/compose.production.yaml" \
    BACKUP_DIR="$ROOT/backups" bash "$RELEASE/scripts/backup-postgres.sh")
fi

rollback() {
  echo "!! Deploy of $TAG failed."
  compose "$RELEASE" "$TAG" logs --no-color --tail 80 migrate api worker web 2>/dev/null || true
  if [ -n "$PREV_DIR" ] && [ -n "$PREV_TAG" ]; then
    echo "==> Rolling back to $PREV_TAG"
    compose "$PREV_DIR" "$PREV_TAG" up -d --no-build --remove-orphans
    healthy "$PREV_DIR" "$PREV_TAG" && echo "==> Rolled back to $PREV_TAG" || echo "!! Rollback is not healthy either"
  fi
  exit 1
}
trap rollback ERR

echo "==> Pulling images"
compose "$RELEASE" "$TAG" pull --quiet
echo "==> Starting (migrations run first)"
compose "$RELEASE" "$TAG" up -d --no-build --remove-orphans
echo "==> Health check"
healthy "$RELEASE" "$TAG"
trap - ERR

ln -sfn "$RELEASE" "$ROOT/current"
echo "$TAG" > "$ROOT/current-tag"
echo "$(date -Is) $TAG" >> "$ROOT/deploys.log"

# Keep the five newest releases and drop images no container uses (GHCR keeps every tag).
ls -1dt "$ROOT"/releases/*/ | tail -n +6 | xargs -r rm -rf
docker image prune -af --filter "until=168h" >/dev/null || true
echo "==> Live: $TAG"
