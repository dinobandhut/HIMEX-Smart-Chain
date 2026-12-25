#!/usr/bin/env bash
set -euo pipefail

ROLE="${1:-rpc}"
ENV_FILE=".env.community"
COMPOSE_FILE="docker-compose.community.yml"

if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Install Docker first: https://docs.docker.com/engine/install/"
  exit 1
fi

case "$ROLE" in
  rpc)
    PROFILES=(--profile rpc)
    EXEC_ENGINE_URL="http://geth:8551"
    ;;
  full)
    PROFILES=(--profile full)
    EXEC_ENGINE_URL="http://geth:8551"
    ;;
  explorer)
    PROFILES=(--profile explorer)
    EXEC_ENGINE_URL="http://geth:8551"
    ;;
  archive)
    PROFILES=(--profile archive)
    EXEC_ENGINE_URL="http://geth-archive:8551"
    ;;
  rpc+explorer)
    PROFILES=(--profile rpc --profile explorer)
    EXEC_ENGINE_URL="http://geth:8551"
    ;;
  *)
    echo "Usage: bash deploy/community/setup-community-node.sh [rpc|full|explorer|archive|rpc+explorer]"
    exit 1
    ;;
esac

mkdir -p data/jwt data/community-geth data/community-geth-archive data/community-lighthouse-bn data/community-postgres

if [ ! -f data/jwt/jwtsecret ]; then
  openssl rand -hex 32 > data/jwt/jwtsecret
  chmod 600 data/jwt/jwtsecret
  echo "Created Engine API JWT secret at data/jwt/jwtsecret"
fi

if [ ! -f "$ENV_FILE" ]; then
  DB_PASS="$(openssl rand -hex 18)"
  JWT_SECRET="$(openssl rand -hex 32)"
  cat > "$ENV_FILE" <<EOF
# Auto-generated community node configuration (keep private!)
PRIMARY_GETH_ENODE=${PRIMARY_GETH_ENODE:-}
PRIMARY_BEACON_BOOTNODE=${PRIMARY_BEACON_BOOTNODE:-}
EXECUTION_ENGINE_URL=${EXEC_ENGINE_URL}
POSTGRES_DB=himex_explorer
POSTGRES_USER=himex_indexer
POSTGRES_PASSWORD=${DB_PASS}
ADMIN_API_JWT_SECRET=${JWT_SECRET}
CORS_ORIGIN=*
EOF
  chmod 600 "$ENV_FILE"
  echo "Created $ENV_FILE with fresh random database and JWT secrets."
else
  # Update EXECUTION_ENGINE_URL safely for the chosen role
  if grep -q '^EXECUTION_ENGINE_URL=' "$ENV_FILE"; then
    sed -i "s|^EXECUTION_ENGINE_URL=.*|EXECUTION_ENGINE_URL=${EXEC_ENGINE_URL}|" "$ENV_FILE"
  else
    echo "EXECUTION_ENGINE_URL=${EXEC_ENGINE_URL}" >> "$ENV_FILE"
  fi
fi

# Fetch live bootnode details from official bootstrap API if not already configured
if [ -z "${PRIMARY_GETH_ENODE:-}" ] && grep -q '^PRIMARY_GETH_ENODE=$' "$ENV_FILE"; then
  BOOT_JSON="$(curl -fsSL --max-time 6 https://explorerhimex.duckdns.org/api/v1/community-nodes/bootstrap 2>/dev/null || true)"
  if [ -n "$BOOT_JSON" ]; then
    AUTO_ENODE="$(printf '%s' "$BOOT_JSON" | node -e "try{const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.gethEnode||'');}catch{}" 2>/dev/null || true)"
    AUTO_ENR="$(printf '%s' "$BOOT_JSON" | node -e "try{const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.beaconEnr||'');}catch{}" 2>/dev/null || true)"
    if [ -n "$AUTO_ENODE" ]; then
      sed -i "s|^PRIMARY_GETH_ENODE=.*|PRIMARY_GETH_ENODE=${AUTO_ENODE}|" "$ENV_FILE"
      echo "Auto-filled PRIMARY_GETH_ENODE from official bootstrap API."
    fi
    if [ -n "$AUTO_ENR" ]; then
      sed -i "s|^PRIMARY_BEACON_BOOTNODE=.*|PRIMARY_BEACON_BOOTNODE=${AUTO_ENR}|" "$ENV_FILE"
      echo "Auto-filled PRIMARY_BEACON_BOOTNODE from official bootstrap API."
    fi
  fi
fi

echo "Starting HIMEX Community Node role: $ROLE"
docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "${PROFILES[@]}" up -d --build

echo ""
echo "Done! Useful checks:"
if [ "$ROLE" = "archive" ]; then
  echo "  RPC check: curl -s -X POST http://127.0.0.1:8555 -H 'Content-Type: application/json' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_chainId\",\"params\":[]}'"
else
  echo "  RPC check: curl -s -X POST http://127.0.0.1:8545 -H 'Content-Type: application/json' -d '{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"eth_chainId\",\"params\":[]}'"
fi
if [ "$ROLE" = "explorer" ] || [ "$ROLE" = "rpc+explorer" ]; then
  echo "  Explorer API check: curl -s http://127.0.0.1:4000/api/v1/stats"
fi
echo "Next: configure HTTPS with deploy/community/nginx-community.conf + certbot, then register your public URL at https://himex.duckdns.org/?view=infrastructure"
