#!/bin/sh
# One-time setup on a fresh Ubuntu/Debian VPS. Run from the unpacked project folder:
#   sudo DOMAIN=game.example.com sh deploy/setup-vps.sh
# Without a domain, use the server's public IP via sslip.io, e.g. DOMAIN=203-0-113-7.sslip.io
set -eu
: "${DOMAIN:?set DOMAIN first}"
if ! command -v docker >/dev/null 2>&1; then
  curl -fsSL https://get.docker.com | sh
fi
cd "$(dirname "$0")"
DOMAIN="$DOMAIN" docker compose up -d --build
echo "Waiting for the game to report healthy..."
for i in $(seq 1 60); do
  if curl -fsS "https://$DOMAIN/health" >/dev/null 2>&1; then echo "Ready: https://$DOMAIN/"; exit 0; fi
  sleep 3
done
echo "Not reachable yet. Check that ports 80 and 443 are open in the cloud firewall, then: docker compose logs" >&2
exit 1
