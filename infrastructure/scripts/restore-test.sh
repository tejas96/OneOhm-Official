#!/usr/bin/env bash
# Proves the off-server backup works: downloads the newest oneohm dump FROM OCI Object Storage,
# restores it into a throwaway PostgreSQL container and compares table and row counts with the
# live database. Touches nothing live. Run on the VM as deploy:
#   bash /opt/oneohm/current/scripts/restore-test.sh
set -euo pipefail
export OCI_CLI_AUTH=instance_principal
RELEASE="$(cd "$(dirname "$0")/.." && pwd)"
cd "$RELEASE"
set -a; . /opt/oneohm/.env; set +a

T="$(mktemp -d /tmp/restore.XXXX)"
trap 'docker rm -f oneohm-restore-test >/dev/null 2>&1; rm -rf "$T"' EXIT

LATEST="$(oci os object list -bn oneohm-backups --prefix db/daily/oneohm- --all \
  --query 'reverse(sort_by(data,&name))[0].name' --raw-output)"
echo "newest off-server dump: $LATEST"
oci os object get -bn oneohm-backups --name "$LATEST" --file "$T/oneohm.dump" >/dev/null

docker run -d --name oneohm-restore-test -e POSTGRES_PASSWORD=restoretest \
  -v "$T:/backup:ro" postgres:17-alpine >/dev/null
for _ in $(seq 1 30); do docker exec oneohm-restore-test pg_isready -U postgres >/dev/null 2>&1 && break; sleep 2; done
sleep 2
docker exec oneohm-restore-test createdb -U postgres oneohm
docker exec oneohm-restore-test pg_restore -U postgres -d oneohm --no-owner --no-acl /backup/oneohm.dump

COUNT="select count(*) || ' tables, ' || coalesce(sum((xpath('/row/c/text()', query_to_xml(
  format('select count(*) as c from %I.%I', schemaname, tablename), false, true, '')))[1]::text::bigint), 0) || ' rows'
  from pg_tables where schemaname not in ('pg_catalog', 'information_schema')"
restored="$(docker exec oneohm-restore-test psql -U postgres -d oneohm -tAc "$COUNT")"
live="$(docker compose -f "$RELEASE/docker/compose.production.yaml" --env-file /opt/oneohm/.env \
  exec -T postgres psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -tAc "$COUNT")"
echo "restored: $restored"
echo "live:     $live   (rows written since the dump make live a little higher)"
