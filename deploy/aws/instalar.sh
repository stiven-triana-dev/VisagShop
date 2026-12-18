#!/usr/bin/env bash
set -euo pipefail

DESTINO="${DESTINO:-/opt/visagshop}"
ORIGEN="${ORIGEN:-https://raw.githubusercontent.com/stiven-triana-dev/VisagShop/main/deploy/aws}"
ARCHIVOS=(docker-compose.prod.yml Caddyfile .env.example copia.sh restaurar.sh)

if [ "$(id -u)" -ne 0 ]; then
  echo "Corre este script con sudo: sudo ./instalar.sh" >&2
  exit 1
fi

paso() { printf '\n== %s\n' "$1"; }

paso "Paquetes del sistema"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq ca-certificates curl unzip postgresql-client > /dev/null

if ! command -v docker > /dev/null; then
  paso "Docker y Docker Compose"
  apt-get install -y -qq docker.io docker-compose-v2 > /dev/null
  systemctl enable --now docker
fi
docker compose version > /dev/null

if ! command -v aws > /dev/null; then
  paso "AWS CLI"
  temporal="$(mktemp -d)"
  curl -fsSL "https://awscli.amazonaws.com/awscli-exe-linux-$(uname -m).zip" -o "$temporal/awscli.zip"
  unzip -q "$temporal/awscli.zip" -d "$temporal"
  "$temporal/aws/install" > /dev/null
  rm -rf "$temporal"
fi

paso "Archivos del despliegue en $DESTINO"
mkdir -p "$DESTINO"
for archivo in "${ARCHIVOS[@]}"; do
  case "$ORIGEN" in
    http*) curl -fsSL "$ORIGEN/$archivo" -o "$DESTINO/$archivo" ;;
    *) cp "$ORIGEN/$archivo" "$DESTINO/$archivo" ;;
  esac
done
chmod 755 "$DESTINO/copia.sh" "$DESTINO/restaurar.sh"
if [ ! -f "$DESTINO/.env" ]; then
  cp "$DESTINO/.env.example" "$DESTINO/.env"
  echo "Se creó $DESTINO/.env vacío: llénalo antes de arrancar la tienda."
fi
chmod 600 "$DESTINO/.env"

paso "Copia diaria a las 3:00 a. m. (hora de Colombia)"
echo "CRON_TZ=America/Bogota
0 3 * * * root $DESTINO/copia.sh >> /var/log/visagshop-copia.log 2>&1" > /etc/cron.d/visagshop-copia
chmod 644 /etc/cron.d/visagshop-copia

paso "Listo"
echo "1. Edita $DESTINO/.env (sudo nano $DESTINO/.env)."
echo "2. Arranca: cd $DESTINO && sudo docker compose -f docker-compose.prod.yml up -d"
echo "3. Comprueba: curl -s http://localhost:3000/health"
