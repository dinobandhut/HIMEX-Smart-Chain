import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Globe,
  HardDrive,
  Server,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { TATA_CHAIN_CONFIG } from '../config/chain';

const STORAGE_ENODE_KEY = 'himex_primary_enode';
const STORAGE_ENR_KEY = 'himex_primary_beacon_enr';

function buildJoinNodeScript(primaryEnode: string, primaryEnr: string): string {
  const safeEnode = primaryEnode.trim().replace(/"/g, '');
  const safeEnr = primaryEnr.trim().replace(/"/g, '');

  return `#!/usr/bin/env bash
set -euo pipefail

# =============================================================================
# HIMEX Smart Chain (Chain ID ${TATA_CHAIN_CONFIG.chainIdDecimal}) — All-in-One Validator Node Installer
# Runs ALL 3 services on a single Ubuntu 24.04 server:
#   1. Blockchain Node  (Geth Execution + Lighthouse Beacon + Validator Client)
#   2. Hardened RPC     (http://<SERVER_IP>/rpc  +  ws://<SERVER_IP>/ws)
#   3. HIMEX Explorer   (PostgreSQL Indexer + API + Web UI at http://<SERVER_IP>/)
#
# Just run this script and paste ONLY your wallet private key when prompted.
# Your private key stays in RAM only (never written to .env, logs, or history).
# =============================================================================

if [[ "\${EUID}" -ne 0 ]]; then
  echo "ERROR: Please run as root: sudo bash $0" >&2
  exit 1
fi

REPO_URL="\${HIMEX_REPO_URL:-https://github.com/dinobandhut/tataservice-blockchain.git}"
APP_DIR="/opt/himex-node"
CHAIN_ID="${TATA_CHAIN_CONFIG.chainIdDecimal}"
FORK_VERSION="0x10810161"
DEPOSIT_CONTRACT="0x4242424242424242424242424242424242424242"
MAIN_RPC="${TATA_CHAIN_CONFIG.rpcUrl}"
SERVER_IP="$(curl -fsS https://api.ipify.org 2>/dev/null || hostname -I | awk '{print $1}')"

PRIMARY_GETH_ENODE="\${PRIMARY_GETH_ENODE:-${safeEnode}}"
PRIMARY_BEACON_BOOTNODE="\${PRIMARY_BEACON_BOOTNODE:-${safeEnr}}"

if [[ -z "\${PRIMARY_GETH_ENODE}" ]]; then
  read -rp "Primary Geth enode (enode://...@IP:30303): " PRIMARY_GETH_ENODE
fi
if [[ -z "\${PRIMARY_BEACON_BOOTNODE}" ]]; then
  read -rp "Primary Lighthouse ENR (enr:-...): " PRIMARY_BEACON_BOOTNODE
fi

# Ask ONLY for the Validator Wallet Private Key (hidden input, RAM only)
read -rsp "Enter your HMX Wallet Private Key (hidden, needs >= 32 HMX): " WALLET_PK
echo ""
if [[ ! "\${WALLET_PK}" =~ ^(0x)?[0-9a-fA-F]{64}$ ]]; then
  unset WALLET_PK
  echo "ERROR: Invalid private key format (expected 64 hex chars)." >&2
  exit 1
fi
[[ "\${WALLET_PK}" != 0x* ]] && WALLET_PK="0x\${WALLET_PK}"

apt-get update
apt-get install -y curl git jq openssl ufw nginx docker.io docker-compose-v2 ca-certificates
if ! command -v node >/dev/null 2>&1 || [[ "$(node -v | sed 's/v//' | cut -d. -f1)" -lt 18 ]]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
systemctl enable --now docker

ufw default deny incoming
ufw default allow outgoing
ufw allow 22/tcp && ufw allow 80/tcp && ufw allow 443/tcp
ufw allow 30303/tcp && ufw allow 30303/udp
ufw allow 9000/tcp && ufw allow 9000/udp
ufw --force enable

if [[ -d "\${APP_DIR}/.git" ]]; then
  git -C "\${APP_DIR}" pull --ff-only origin main || true
else
  git clone --depth 1 "\${REPO_URL}" "\${APP_DIR}"
fi
cd "\${APP_DIR}"

mkdir -p data/jwt data/validator_keys data/geth data/lighthouse-bn data/postgres
chmod 700 data/jwt data/validator_keys
[[ -f data/jwt/jwtsecret ]] || (openssl rand -hex 32 | tr -d '\\n' > data/jwt/jwtsecret && chmod 600 data/jwt/jwtsecret)

PG_PASS="$(openssl rand -hex 24)"
JWT_SECRET="$(openssl rand -hex 32)"
METRICS_TOK="$(openssl rand -hex 24)"

export WALLET_PK
VALIDATOR_ADDR="$(npm --prefix backend install --no-save ethers >/dev/null 2>&1; NODE_PATH=./backend/node_modules node -e "const { Wallet } = require('ethers'); console.log(new Wallet(process.env.WALLET_PK).address);")"
echo "Connected Validator Wallet: \${VALIDATOR_ADDR}"

cat > .env <<EOF
PRIMARY_GETH_ENODE="\${PRIMARY_GETH_ENODE}"
PRIMARY_BEACON_BOOTNODE="\${PRIMARY_BEACON_BOOTNODE}"
POSTGRES_DB=tata_explorer
POSTGRES_USER=tata_indexer
POSTGRES_PASSWORD=\${PG_PASS}
ADMIN_API_JWT_SECRET=\${JWT_SECRET}
METRICS_TOKEN=\${METRICS_TOK}
CORS_ORIGIN=*
EOF
chmod 600 .env

# Build & serve HIMEX Explorer + /rpc + /ws via Nginx
npm install
VITE_HIMEX_BACKUP_RPC_URLS="\${MAIN_RPC}" npm run build
rm -rf /var/www/himex-explorer && mkdir -p /var/www/himex-explorer
cp -r dist/* /var/www/himex-explorer/

cat > /etc/nginx/sites-available/himex-node <<'NGINX'
limit_req_zone $binary_remote_addr zone=himex_rpc:10m rate=25r/s;
limit_req_zone $binary_remote_addr zone=himex_api:10m rate=30r/s;
server {
    listen 80 default_server;
    listen [::]:80 default_server;
    server_name _;
    server_tokens off;
    client_max_body_size 1m;
    location = /rpc {
        limit_req zone=himex_rpc burst=50 nodelay;
        proxy_pass http://127.0.0.1:4000/rpc;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
    location = /ws {
        proxy_pass http://127.0.0.1:8546;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
    }
    location /api/ {
        limit_req zone=himex_api burst=40 nodelay;
        proxy_pass http://127.0.0.1:4000/api/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
    location = /metrics { allow 127.0.0.1; deny all; proxy_pass http://127.0.0.1:4000/metrics; }
    root /var/www/himex-explorer;
    index index.html;
    location / { try_files $uri $uri/ /index.html; }
}
NGINX
ln -sf /etc/nginx/sites-available/himex-node /etc/nginx/sites-enabled/himex-node
rm -f /etc/nginx/sites-enabled/default
nginx -t && systemctl reload nginx

# Start Blockchain (Geth + Lighthouse BN) + PostgreSQL + Explorer API + RPC
docker compose -f deploy/ubuntu-24.04/backup-node-compose.yml up -d --build

# Generate unique BLS Validator Keystore & send 32 HMX deposit
if [[ ! -d data/validator_keys/keys ]] || [[ -z "$(ls -A data/validator_keys/keys 2>/dev/null || true)" ]]; then
  GENESIS_IMG="ethpandaops/ethereum-genesis-generator:master"
  MNEMONIC="$(docker run --rm --entrypoint eth2-val-tools "\${GENESIS_IMG}" mnemonic)"
  echo "SAVE THIS VALIDATOR MNEMONIC OFFLINE (SHOWN ONLY ONCE): \${MNEMONIC}"

  docker run --rm -v "$(pwd)/data/validator_keys:/out" --entrypoint eth2-val-tools "\${GENESIS_IMG}" \
    keystores --out-loc /out/generated --source-min 0 --source-max 1 --source-mnemonic "\${MNEMONIC}"
  docker run --rm -v "$(pwd)/data/validator_keys:/out" --entrypoint eth2-val-tools "\${GENESIS_IMG}" \
    deposit-data --source-min 0 --source-max 1 --amount 32000000000 --fork-version "\${FORK_VERSION}" \
    --withdrawals-mnemonic "\${MNEMONIC}" --as-json-list > data/validator_keys/deposit_data.json

  mkdir -p data/validator_keys/keys data/validator_keys/secrets
  cp -a data/validator_keys/generated/keys/. data/validator_keys/keys/
  cp -a data/validator_keys/generated/secrets/. data/validator_keys/secrets/
  chmod 700 data/validator_keys/keys data/validator_keys/secrets
  find data/validator_keys/keys data/validator_keys/secrets -type f -exec chmod 600 {} +
  unset MNEMONIC

  NODE_PATH="./backend/node_modules" MAIN_RPC="\${MAIN_RPC}" DEPOSIT_CONTRACT="\${DEPOSIT_CONTRACT}" CHAIN_ID="\${CHAIN_ID}" node -e "
    const fs = require('node:fs');
    const { Contract, JsonRpcProvider, Wallet, formatEther, parseEther } = require('ethers');
    (async () => {
      const provider = new JsonRpcProvider(process.env.MAIN_RPC, Number(process.env.CHAIN_ID), { staticNetwork: true });
      const wallet = new Wallet(process.env.WALLET_PK, provider);
      const bal = await provider.getBalance(wallet.address);
      if (bal < parseEther('32.01')) {
        console.log('Fund ' + wallet.address + ' with >= 32.01 HMX (current: ' + formatEther(bal) + ' HMX).');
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
      console.log('32 HMX Deposit tx:', tx.hash);
      await tx.wait(1);
      console.log('32 HMX Deposit CONFIRMED!');
    })().catch((e) => console.error('Deposit notice:', e.message));
  "
fi

unset WALLET_PK

# Start Lighthouse Validator Client
docker rm -f himex-validator-vc >/dev/null 2>&1 || true
docker run -d --name himex-validator-vc --restart unless-stopped \
  --network "\${APP_DIR##*/}_himex-backup-net" \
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
  --suggested-fee-recipient="\${VALIDATOR_ADDR}" \
  --graffiti="HIMEX-Validator"

echo "DONE! Explorer: http://\${SERVER_IP}/ | RPC: http://\${SERVER_IP}/rpc | API: http://\${SERVER_IP}/api/v1/stats"`;
}

export function ValidatorNodeModal({ onClose }: { onClose: () => void }) {
  const [primaryEnode, setPrimaryEnode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(STORAGE_ENODE_KEY) ?? '';
  });
  const [primaryEnr, setPrimaryEnr] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    return window.localStorage.getItem(STORAGE_ENR_KEY) ?? '';
  });
  const [copiedTarget, setCopiedTarget] = useState<'script' | 'run' | 'owner' | null>(null);
  const [showOwnerCmds, setShowOwnerCmds] = useState(false);

  const scriptText = useMemo(
    () => buildJoinNodeScript(primaryEnode, primaryEnr),
    [primaryEnode, primaryEnr]
  );

  const quickRunCmd = 'chmod +x join-validator-node.sh && sudo bash join-validator-node.sh';
  const ownerLookupCmd = [
    'docker compose exec geth geth attach --exec "admin.nodeInfo.enode" /root/.ethereum/geth.ipc',
    'curl -s http://127.0.0.1:5052/eth/v1/node/identity | grep -o \'"enr":"[^"]*"\'',
  ].join('\n');

  const handleCopy = (target: 'script' | 'run' | 'owner', text: string) => {
    void navigator.clipboard?.writeText(text);
    setCopiedTarget(target);
    setTimeout(() => setCopiedTarget(null), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([scriptText], { type: 'text/x-shellscript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'join-validator-node.sh';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-3 sm:p-4">
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
              <Server className="w-4 h-4 text-teal-700" />
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 truncate">
                Validator Node Setup (Blockchain + RPC + Explorer)
              </h2>
              <p className="text-xs text-slate-500">
                Ubuntu 24.04 · Chain ID {TATA_CHAIN_CONFIG.chainIdDecimal} · Just enter your wallet private key in your VPS terminal
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Validator Node modal"
            className="p-1.5 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-md shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {/* 3-in-1 Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <HardDrive className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Blockchain & Validator</div>
                <div className="text-slate-500 mt-0.5">Geth + Lighthouse BN + VC (32 HMX)</div>
              </div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <Terminal className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Hardened RPC & WS</div>
                <div className="text-slate-500 mt-0.5">http://SERVER_IP/rpc & /ws</div>
              </div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200 flex items-start gap-2.5">
              <Globe className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-slate-900">Explorer & Indexer</div>
                <div className="text-slate-500 mt-0.5">PostgreSQL + API + Web UI</div>
              </div>
            </div>
          </div>

          {/* Security Notice */}
          <div className="p-3 rounded-md bg-amber-50 border border-amber-200 flex items-start gap-2.5 text-amber-900">
            <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <span className="font-semibold">Private Key Safety:</span> Never paste your wallet private key into this website. Run <code className="font-mono bg-white px-1 py-0.5 rounded border border-amber-200">join-validator-node.sh</code> on your own server — it asks for your private key with hidden input, keeps it in RAM only, sends the 32 HMX deposit, starts your validator, and clears it immediately.
            </div>
          </div>

          {/* Optional Pre-fill Bootnodes */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                Primary Server Bootnodes (Optional pre-fill into script)
              </span>
              <button
                type="button"
                onClick={() => setShowOwnerCmds((v) => !v)}
                className="text-teal-700 hover:underline font-medium"
              >
                {showOwnerCmds ? 'Hide owner commands' : 'How to get enode & ENR?'}
              </button>
            </div>

            {showOwnerCmds && (
              <div className="p-3 rounded-md bg-slate-900 text-slate-100 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-slate-300">
                    Run on primary VPS (replace 127.0.0.1 in enode with public IP):
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy('owner', ownerLookupCmd)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] bg-slate-800 hover:bg-slate-700 rounded border border-slate-700"
                  >
                    {copiedTarget === 'owner' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTarget === 'owner' ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="text-[11px] font-mono whitespace-pre-wrap break-all text-teal-200">
                  {ownerLookupCmd}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Primary Geth enode
                </label>
                <input
                  type="text"
                  value={primaryEnode}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPrimaryEnode(val);
                    window.localStorage.setItem(STORAGE_ENODE_KEY, val);
                  }}
                  placeholder="enode://...@YOUR_PRIMARY_IP:30303"
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  Primary Lighthouse ENR
                </label>
                <input
                  type="text"
                  value={primaryEnr}
                  onChange={(e) => {
                    const val = e.target.value;
                    setPrimaryEnr(val);
                    window.localStorage.setItem(STORAGE_ENR_KEY, val);
                  }}
                  placeholder="enr:-..."
                  className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>

          {/* Quick Run Command */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">Quick Run Command on Server</span>
              <button
                type="button"
                onClick={() => handleCopy('run', quickRunCmd)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
              >
                {copiedTarget === 'run' ? <Check className="w-3 h-3 text-emerald-700" /> : <Copy className="w-3 h-3" />}
                <span>{copiedTarget === 'run' ? 'Copied' : 'Copy Command'}</span>
              </button>
            </div>
            <pre className="p-3 rounded-md bg-slate-900 text-teal-200 font-mono text-[11px] overflow-x-auto">
              {quickRunCmd}
            </pre>
          </div>

          {/* Full Server Code Block */}
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold text-slate-900">
                Full Setup Script (<span className="font-mono">join-validator-node.sh</span>)
              </span>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleCopy('script', scriptText)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
                >
                  {copiedTarget === 'script' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedTarget === 'script' ? 'Script Copied' : 'Copy Full Code'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download .sh</span>
                </button>
              </div>
            </div>
            <pre className="p-3.5 rounded-md bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto max-h-80 border border-slate-800">
              {scriptText}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}
