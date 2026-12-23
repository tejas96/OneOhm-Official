#!/usr/bin/env bash
# Nightly off-server backup on the production VM (systemd timer oneohm-backup.timer, 02:00 IST).
#   1. PostgreSQL dumps (oneohm, temporal, temporal_visibility) via backup-postgres.sh.
#   2. Uploaded files: mirror the RustFS bucket to plain files with rclone.
#   3. Copy both to OCI Object Storage bucket "oneohm-backups" (instance principal: no keys on
#      the VM; policy oneohm-prod-server-backups allows only this bucket).
#   4. Post metric oneohm_backup/backup_success (1 ok, 0 failed). An OCI alarm emails when it
#      is 0 or missing for about 25 hours.
set -euo pipefail

ROOT=/opt/oneohm
RELEASE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RELEASE"
BACKUP_DIR="$ROOT/backups"
BUCKET=oneohm-backups
REGION=ap-mumbai-1
RCLONE_IMAGE=rclone/rclone:1.69.3
export OCI_CLI_AUTH=instance_principal OCI_CLI_REGION="$REGION"

metric() {
  local compartment
  compartment="$(curl -fsS -H 'Authorization: Bearer Oracle' http://169.254.169.254/opc/v2/instance/compartmentId)"
  oci monitoring metric-data post \
    --endpoint "https://telemetry-ingestion.$REGION.oraclecloud.com" \
    --metric-data "[{\"namespace\":\"oneohm_backup\",\"compartmentId\":\"$compartment\",\"name\":\"backup_success\",\"dimensions\":{\"host\":\"$(hostname)\"},\"datapoints\":[{\"timestamp\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"value\":$1}]}]" \
    >/dev/null
}
trap 'echo "!! backup failed"; metric 0 || true' ERR

set -a; . "$ROOT/.env"; set +a

echo "==> Database dumps"
COMPOSE_FILE="$RELEASE/docker/compose.production.yaml" BACKUP_DIR="$BACKUP_DIR" \
  bash "$RELEASE/scripts/backup-postgres.sh"

echo "==> Uploaded files (RustFS -> $BACKUP_DIR/files)"
mkdir -p "$BACKUP_DIR/files"
docker run --rm --network oneohm-prod_default \
  --user "$(id -u):$(id -g)" -v "$BACKUP_DIR/files:/data" \
  -e RCLONE_CONFIG_SRC_TYPE=s3 -e RCLONE_CONFIG_SRC_PROVIDER=Other \
  -e RCLONE_CONFIG_SRC_ENDPOINT=http://object-store:9000 \
  -e RCLONE_CONFIG_SRC_ACCESS_KEY_ID="$STORAGE_ACCESS_KEY" \
  -e RCLONE_CONFIG_SRC_SECRET_ACCESS_KEY="$STORAGE_SECRET_KEY" \
  -e RCLONE_CONFIG_SRC_REGION="${STORAGE_REGION:-ap-south-1}" \
  -e RCLONE_CONFIG_SRC_FORCE_PATH_STYLE=true \
  "$RCLONE_IMAGE" sync "src:${STORAGE_BUCKET:-oneohm-files}" /data --stats-one-line -q

echo "==> Upload to Object Storage ($BUCKET)"
# Dumps mirror the local 14-daily / 8-weekly rotation. Files are never deleted off-server,
# so a file removed by mistake can still be recovered.
oci os object sync -bn "$BUCKET" --src-dir "$BACKUP_DIR/daily" --prefix db/daily/ --delete >/dev/null
oci os object sync -bn "$BUCKET" --src-dir "$BACKUP_DIR/weekly" --prefix db/weekly/ --delete >/dev/null
oci os object sync -bn "$BUCKET" --src-dir "$BACKUP_DIR/files" --prefix files/ >/dev/null

metric 1
echo "==> Backup done $(date -Is)"
