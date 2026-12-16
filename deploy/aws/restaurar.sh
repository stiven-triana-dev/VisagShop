#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"

if [ $# -ne 2 ]; then
  echo "Uso: ./restaurar.sh <archivo-en-s3> <url-de-la-base-destino>" >&2
  echo "Ejemplo: ./restaurar.sh visagshop-20270110T080000Z.sql.gz postgresql://.../visagshop_prueba" >&2
  exit 1
fi
archivo="$1"
destino="$2"

leer() { grep -E "^$1=" .env | head -1 | cut -d= -f2-; }
bucket="$(leer BUCKET_COPIAS)"
produccion="$(leer DATABASE_URL)"
if [ "$destino" = "$produccion" ] && [ "${CONFIRMO_PRODUCCION:-}" != "si" ]; then
  echo "La base destino es la de producción. Si de verdad quieres sobrescribirla, repite con CONFIRMO_PRODUCCION=si." >&2
  exit 1
fi

temporal="$(mktemp -d)"
trap 'rm -rf "$temporal"' EXIT
aws s3 cp "s3://$bucket/diarias/$archivo" "$temporal/$archivo" --only-show-errors
gzip -t "$temporal/$archivo"
gunzip -c "$temporal/$archivo" | psql "$destino" --quiet -v ON_ERROR_STOP=1 > /dev/null
echo "Restaurada en la base destino. Productos: $(psql "$destino" -tAc 'SELECT count(*) FROM products')"
