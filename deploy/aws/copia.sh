#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

leer() { grep -E "^$1=" .env | head -1 | cut -d= -f2-; }
base="$(leer DATABASE_URL)"
bucket="$(leer BUCKET_COPIAS)"
if [ -z "$base" ] || [ -z "$bucket" ]; then
  echo "Faltan DATABASE_URL o BUCKET_COPIAS en .env" >&2
  exit 1
fi

archivo="visagshop-$(date -u +%Y%m%dT%H%M%SZ).sql.gz"
temporal="$(mktemp -d)"
trap 'rm -rf "$temporal"' EXIT

pg_dump --no-owner --no-privileges "$base" | gzip -9 > "$temporal/$archivo"
gzip -t "$temporal/$archivo"
aws s3 cp "$temporal/$archivo" "s3://$bucket/diarias/$archivo" --only-show-errors
echo "Copia subida: s3://$bucket/diarias/$archivo ($(du -h "$temporal/$archivo" | cut -f1))"
