#!/usr/bin/env bash
# Every 5 minutes (systemd timer oneohm-health.timer) the VM reports its health to OCI
# Monitoring, namespace oneohm_health. OCI alarms email topic oneohm-alerts when:
#   site_up < 1 (app not answering over public HTTPS), or no data for 15 min (VM down),
#   disk_used_pct > 80, mem_used_pct > 90, tls_days_left < 14, services_down > 0.
# Uses instance-principal auth (policy oneohm-prod-server-backups): no keys on the VM.
set -uo pipefail

DOMAIN="${ONEOHM_DOMAIN:-app.solaroneohm.in}"
REGION=ap-mumbai-1
export OCI_CLI_AUTH=instance_principal OCI_CLI_REGION="$REGION"

site_up=0
curl -fsS -m 15 "https://$DOMAIN/api/v1/health/ready" >/dev/null 2>&1 && site_up=1

disk_used_pct="$(df --output=pcent / | tail -1 | tr -dc '0-9')"
mem_used_pct="$(free | awk '/Mem/ { printf "%.1f", ($2 - $7) / $2 * 100 }')"

expiry="$(echo | timeout 10 openssl s_client -connect 127.0.0.1:443 -servername "$DOMAIN" 2>/dev/null \
  | openssl x509 -noout -enddate 2>/dev/null | cut -d= -f2)"
tls_days_left=0
[ -n "$expiry" ] && tls_days_left=$(( ($(date -d "$expiry" +%s) - $(date +%s)) / 86400 ))

services_down=0
for svc in api web worker caddy postgres temporal object-store; do
  [ -n "$(docker ps -q --filter "label=com.docker.compose.project=oneohm-prod" \
    --filter "label=com.docker.compose.service=$svc" --filter status=running)" ] || services_down=$((services_down + 1))
done

compartment="$(curl -fsS -m 5 -H 'Authorization: Bearer Oracle' http://169.254.169.254/opc/v2/instance/compartmentId)"
now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
point() { printf '{"namespace":"oneohm_health","compartmentId":"%s","name":"%s","dimensions":{"host":"%s"},"datapoints":[{"timestamp":"%s","value":%s}]}' \
  "$compartment" "$1" "$(hostname)" "$now" "$2"; }

oci monitoring metric-data post --endpoint "https://telemetry-ingestion.$REGION.oraclecloud.com" \
  --metric-data "[$(point site_up $site_up),$(point disk_used_pct "$disk_used_pct"),$(point mem_used_pct "$mem_used_pct"),$(point tls_days_left $tls_days_left),$(point services_down $services_down)]" \
  >/dev/null

echo "site_up=$site_up disk=$disk_used_pct% mem=$mem_used_pct% tls_days=$tls_days_left services_down=$services_down"
