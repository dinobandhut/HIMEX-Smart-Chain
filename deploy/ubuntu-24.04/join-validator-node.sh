#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# HIMEX Smart Chain (Chain ID 810161) — All-in-One Validator Node Installer
# Runs ALL 3 services on a single Ubuntu 24.04 server:
#   1. Blockchain Node  (Geth Execution + Lighthouse Beacon + Validator Client)
#   2. Hardened RPC     (http://<SERVER_IP>/rpc  +  ws://<SERVER_IP>/ws)
#   3. HIMEX Explorer   (PostgreSQL Indexer + API + Web UI at http://<SERVER_IP>/)
#
# Onboarding:
#   Run this script on your VPS and paste ONLY your wallet private key when
#   prompted (hidden input — never written to .env, disk logs, or bash history).
# =============================================================================

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Please run as root: sudo bash $0" >&2
  exit 1
fi

REPO_URL="${HIMEX_REPO_URL:-https://github.com/dinobandhut/tataservice-blockchain.git}"
APP_DIR="/opt/himex-node"
CHAIN_ID="810161"
FORK_VERSION="0x10810161"
DEPOSIT_CONTRACT="0x4242424242424242424242424242424242424242"
MAIN_RPC="https://rpchimex.duckdns.org/rpc"
SERVER_IP="$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"

PRIMARY_GETH_ENODE="${PRIMARY_GETH_ENODE:-}"
PRIMARY_BEACON_BOOTNODE="${PRIMARY_BEACON_BOOTNODE:-}"

echo "==================================================================="
echo "  HIMEX Smart Chain — Validator + RPC + Explorer Node Setup"
echo "  Server IP: ${SERVER_IP} | Chain ID: ${CHAIN_ID}"
echo "==================================================================="

# 1. Ask for Primary P2P Bootnodes if not pre-configured
if [[ -z "${PRIMARY_GETH_ENODE}" ]]; then
  read -rp "Primary Geth enode (enode://...@IP:30303): " PRIMARY_GETH_ENODE
fi
if [[ -z "${PRIMARY_BEACON_BOOTNODE}" ]]; then
  read -rp "Primary Lighthouse ENR (enr:-...): " PRIMARY_BEACON_BOOTNODE
fi

if [[ -z "${PRIMARY_GETH_ENODE}" || -z "${PRIMARY_BEACON_BOOTNODE}" ]]; then
  echo "ERROR: Both PRIMARY_GETH_ENODE and PRIMARY_BEACON_BOOTNODE are required to join the network." >&2
  exit 1
fi

# 2. Ask ONLY for the Validator Wallet Private Key (hidden input, RAM only)
read -rsp "Enter your HMX Wallet Private Key (input hidden, needs >= 32 HMX): " WALLET_PK
echo ""
if [[ ! "${WALLET_PK}" =~ ^(0x)?[0-9a-fA-F]{64}$ ]]; then
  unset WALLET_PK
  echo "ERROR: Invalid private key format (expected 64 hex chars)." >&2
  exit 1
fi
[[ "${WALLET_PK}" != 0x* ]] && WALLET_PK="0x${WALLET_PK}"

# 3. Install required packages (Docker, Compose v2, Node.js 20, Nginx, UFW)
apt-get update
apt-get install -y curl git jq openssl ufw nginx docker.io docker-compose-v2 ca-certificates

if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 18 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi

systemctl enable --now docker

# 4. Firewall hardening (allow SSH, HTTP/HTTPS, Execution P2P, Consensus P2P only)
ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 30303/tcp
ufw allow 30303/udp
ufw allow 9000/tcp
ufw allow 9000/udp
ufw --force enable

# 5. Clone or update HIMEX Smart Chain repository
if [[ -d "${APP_DIR}/.git" ]]; then
  git -C "${APP_DIR}" pull --ff-only origin main || true
else
  git clone --depth 1 "${REPO_URL}" "${APP_DIR}"
fi
cd "${APP_DIR}"

# 6. Prepare secure JWT, DB password, and JWT API secret (auto-generated)
mkdir -p data/jwt data/validator_keys data/geth data/lighthouse-bn data/postgres
chmod 700 data/jwt data/validator_keys
if [[ ! -f data/jwt/jwtsecret ]]; then
  openssl rand -hex 32 | tr -d '\n' > data/jwt/jwtsecret
  chmod 600 data/jwt/jwtsecret
fi

if [[ ! -f .env ]]; then
  PG_PASS="$(openssl rand -hex 24)"
  JWT_SECRET="$(openssl rand -hex 32)"
  METRICS_TOK="$(openssl rand -hex 24)"
else
  source .env
  PG_PASS="${POSTGRES_PASSWORD:-$(openssl rand -hex 24)}"
  JWT_SECRET="${ADMIN_API_JWT_SECRET:-$(openssl rand -hex 32)}"
  METRICS_TOK="${METRICS_TOKEN:-$(openssl rand -hex 24)}"
fi

# 7. Derive Wallet Address & Check HMX Balance (private key stays in RAM only)
export WALLET_PK
VALIDATOR_ADDR="$(node -e "
  const { Wallet } = require('ethers');
  console.log(new Wallet(process.env.WALLET_PK).address);
" 2>/dev/null || (npm --prefix backend install --no-save ethers >/dev/null 2>&1 && NODE_PATH=./backend/node_modules node -e "
  const { Wallet } = require('ethers');
  console.log(new Wallet(process.env.WALLET_PK).address);
"))"
echo "Connected Validator Wallet: ${VALIDATOR_ADDR}"

cat > .env <<EOF
PRIMARY_GETH_ENODE="${PRIMARY_GETH_ENODE}"
PRIMARY_BEACON_BOOTNODE="${PRIMARY_BEACON_BOOTNODE}"
POSTGRES_DB=tata_explorer
POSTGRES_USER=tata_indexer
POSTGRES_PASSWORD=${PG_PASS}
ADMIN_API_JWT_SECRET=${JWT_SECRET}
METRICS_TOKEN=${METRICS_TOK}
CORS_ORIGIN=*
EOF
chmod 600 .env

# 8. Build Explorer Frontend & Serve via Nginx (alongside hardened /rpc & /api/)
npm install
VITE_HIMEX_BACKUP_RPC_URLS="${MAIN_RPC}" npm run build
rm -rf /var/www/himex-explorer
mkdir -p /var/www/himex-explorer
cp -r dist/* /var/www/himex-explorer/

cat > /etc/nginx/sites-available/himex-node <<'NGINX'
limit_req_zone $binary_remote_addr zone=himex_rpc:10m rate=25r/s;
limit_req_zone $binary_remote_addr zone=himex_api:10m rate=30r/s;
limit_conn_zone $binary_remote_addr zone=himex_conn:10m;

server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;

    server_tokens off;
    limit_conn himex_conn 40;
    add_header X-Frame-Options "SAMEORIGIN" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    client_max_body_size 1m;

    location = /rpc {
        limit_req zone=himex_rpc burst=50 nodelay;
        proxy_pass http://127.0.0.1:4000/rpc;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 20s;
    }

    location = /ws {
        limit_req zone=himex_rpc burst=50 nodelay;
        proxy_pass http://127.0.0.1:8546;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_read_timeout 60s;
    }

    location /api/ {
        limit_req zone=himex_api burst=40 nodelay;
        proxy_pass http://127.0.0.1:4000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location = /metrics {
        allow 127.0.0.1;
        deny all;
        proxy_pass http://127.0.0.1:4000/metrics;
    }

    root /var/www/himex-explorer;
    index index.html;
    location / {
        try_files $uri $uri/ /index.html;
    }
}
NGINX
ln -sf /etc/nginx/sites-available/himex-node /etc/nginx/sites-enabled/himex-node
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# 9. Start Blockchain (Geth + Lighthouse BN) + PostgreSQL + Explorer API + RPC
docker compose -f deploy/ubuntu-24.04/backup-node-compose.yml up -d --build

# 10. Generate Unique EIP-2335 Validator Keystore & Send 32 HMX Deposit
if [[ ! -d data/validator_keys/keys ]] || [[ -z "$(ls -A data/validator_keys/keys 2>/dev/null || true)" ]]; then
  echo "Generating unique EIP-2335 BLS validator keystore..."
  GENESIS_IMG="ethpandaops/ethereum-genesis-generator:master"
  MNEMONIC="$(docker run --rm --entrypoint eth2-val-tools "${GENESIS_IMG}" mnemonic)"
  echo "==================================================================="
  echo "  SAVE THIS VALIDATOR MNEMONIC OFFLINE (SHOWN ONLY ONCE):"
  echo "  ${MNEMONIC}"
  echo "==================================================================="

  docker run --rm -v "$(pwd)/data/validator_keys:/out" \
    --entrypoint eth2-val-tools "${GENESIS_IMG}" \
    keystores --out-loc /out/generated \
    --source-min 0 --source-max 1 \
    --source-mnemonic "${MNEMONIC}"

  docker run --rm -v "$(pwd)/data/validator_keys:/out" \
    --entrypoint eth2-val-tools "${GENESIS_IMG}" \
    deposit-data \
    --source-min 0 --source-max 1 \
    --amount 32000000000 \
    --fork-version "${FORK_VERSION}" \
    --withdrawals-mnemonic "${MNEMONIC}" \
    --as-json-list \
    > data/validator_keys/deposit_data.json

  mkdir -p data/validator_keys/keys data/validator_keys/secrets
  cp -a data/validator_keys/generated/keys/. data/validator_keys/keys/
  cp -a data/validator_keys/generated/secrets/. data/validator_keys/secrets/
  chmod 700 data/validator_keys/keys data/validator_keys/secrets
  find data/validator_keys/keys data/validator_keys/secrets -type f -exec chmod 600 {} +
  unset MNEMONIC

  # Send exact 32 HMX deposit if wallet balance is sufficient
  NODE_PATH="./backend/node_modules" \
  MAIN_RPC="${MAIN_RPC}" \
  DEPOSIT_CONTRACT="${DEPOSIT_CONTRACT}" \
  CHAIN_ID="${CHAIN_ID}" \
  node -e "
    const fs = require('node:fs');
    const { Contract, JsonRpcProvider, Wallet, formatEther, parseEther } = require('ethers');
    (async () => {
      const provider = new JsonRpcProvider(process.env.MAIN_RPC, Number(process.env.CHAIN_ID), { staticNetwork: true });
      const wallet = new Wallet(process.env.WALLET_PK, provider);
      const bal = await provider.getBalance(wallet.address);
      const needed = parseEther('32.01');
      if (bal < needed) {
        console.log('NOTE: Wallet ' + wallet.address + ' has ' + formatEther(bal) + ' HMX (< 32.01 HMX).');
        console.log('Fund this wallet with >= 32.01 HMX, then run the deposit command later to activate.');
        return;
      }
      const d = JSON.parse(fs.readFileSync('data/validator_keys/deposit_data.json', 'utf8'))[0];
      const abi = ['function deposit(bytes pubkey, bytes withdrawal_credentials, bytes signature, bytes32 deposit_data_root) payable'];
      const feeData = await provider.getFeeData();
      const tx = await new Contract(process.env.DEPOSIT_CONTRACT, abi, wallet).deposit(
        '0x' + d.pubkey.replace(/^0x/, ''),
        '0x' + d.withdrawal_credentials.replace(/^0x/, ''),
        '0x' + d.signature.replace(/^0x/, ''),
        '0x' + d.deposit_data_root.replace(/^0x/, ''),
        { value: parseEther('32'), gasPrice: feeData.gasPrice || 32840722495n }
      );
      console.log('32 HMX Deposit submitted:', tx.hash);
      await tx.wait(1);
      console.log('32 HMX Deposit CONFIRMED on-chain!');
    })().catch((e) => { console.error('Deposit notice:', e.message); });
  "
fi

# 11. Clear private key from memory immediately!
unset WALLET_PK

# 12. Start Lighthouse Validator Client connected to local Beacon Node
docker rm -f himex-validator-vc >/dev/null 2>&1 || true
docker run -d --name himex-validator-vc --restart unless-stopped \
  --network "${APP_DIR##*/}_himex-backup-net" \
  -v "$(pwd)/data/validator_keys/keys:/validators:rw" \
  -v "$(pwd)/data/validator_keys/secrets:/secrets:ro" \
  -v "$(pwd)/network/consensus:/consensus:ro" \
  sigp/lighthouse:v6.0.1 \
  lighthouse vc \
  --testnet-dir=/consensus \
  --validators-dir=/validators \
  --secrets-dir=/secrets \
  --init-slashing-protection \
  --beacon-nodes=http://himex-backup-lighthouse-bn:5052 \
  --suggested-fee-recipient="${VALIDATOR_ADDR}" \
  --graffiti="HIMEX-Validator"

echo "==================================================================="
echo "  DONE! All 3 HIMEX Services Are Running on This Server:"
echo "  • Explorer : http://${SERVER_IP}/"
echo "  • RPC URL  : http://${SERVER_IP}/rpc"
echo "  • API      : http://${SERVER_IP}/api/v1/stats"
echo "  • Validator Fee Recipient: ${VALIDATOR_ADDR}"
echo "  (Your private key was NOT saved anywhere on this server.)"
echo "==================================================================="
