import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserProvider, keccak256 } from 'ethers';
import { ml_dsa65 } from '@noble/post-quantum/ml-dsa.js';
import {
  Activity,
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Gavel,
  HardDrive,
  KeyRound,
  Lock,
  Pickaxe,
  Plus,
  RefreshCw,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  EMISSION_300Y_CONFIG,
  QUANTUM_SECURITY_CONFIG,
  TATA_CHAIN_CONFIG,
  computePoolEmission,
  computeRequiredTxPerBlock,
} from '../config/chain';
import { EthereumProvider } from '../hooks/useMetaMask';
import {
  CommunityBootstrapInfo,
  CommunityNodeRecord,
  CommunityNodeType,
  CommunityPoolSummary,
  TataExplorerClient,
} from '../services/explorerClient';
import { shortHash } from './Formatters';
import { CommunityDistributorCard } from './CommunityDistributorCard';
import { GovernanceEip1559Card } from './GovernanceEip1559Card';

type InfraTab = 'overview' | 'connect' | 'governance' | 'quantum';

interface CommunityInfrastructureViewProps {
  client: TataExplorerClient;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  isChainOwner: boolean;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void> | void;
  onNavigate: (view: 'validators' | 'mining' | 'dashboard') => void;
}

const NODE_TYPE_META: Record<
  CommunityNodeType,
  {
    label: string;
    shortLabel: string;
    desc: string;
    ports: string;
    specs: string;
    endpointPlaceholder: string;
    labelPlaceholder: string;
  }
> = {
  public_rpc: {
    label: 'Public RPC Server',
    shortLabel: 'Public RPC',
    desc: 'HTTPS JSON-RPC endpoint serving wallets, dApps & users (MetaMask, Trust Wallet, ethers.js).',
    ports: '443 (HTTPS) · 30303 (TCP/UDP) · 9000 (TCP/UDP)',
    specs: '4 vCPU · 8 GB RAM · 200 GB NVMe SSD',
    endpointPlaceholder: 'https://rpc.your-community-domain.org/rpc',
    labelPlaceholder: 'e.g. Dhaka Public RPC #1',
  },
  explorer: {
    label: 'Explorer Server',
    shortLabel: 'Explorer',
    desc: 'Independent HIMEX block explorer & REST indexer API serving transaction and address lookups.',
    ports: '443 (HTTPS) · 30303 (TCP/UDP) · 9000 (TCP/UDP)',
    specs: '4 vCPU · 8 GB RAM · 300 GB NVMe SSD',
    endpointPlaceholder: 'https://explorer.your-community-domain.org',
    labelPlaceholder: 'e.g. Dhaka Explorer Server #1',
  },
  full_node: {
    label: 'Community Full Node',
    shortLabel: 'Full Node',
    desc: 'Verifies every block and transaction independently, strengthening P2P decentralization.',
    ports: '30303 (Geth P2P) · 9000 (Beacon P2P) · 443 (HTTPS health RPC)',
    specs: '2–4 vCPU · 4–8 GB RAM · 150 GB SSD',
    endpointPlaceholder: 'https://node.your-community-domain.org/rpc',
    labelPlaceholder: 'e.g. Singapore Full Node #1',
  },
  backup_archive: {
    label: 'Backup & Archive Node',
    shortLabel: 'Backup / Archive',
    desc: 'Retains complete historical state (--gcmode=archive) verified via block #0 lookup for audits & recovery.',
    ports: '443 (HTTPS → :8555) · 30304 (TCP/UDP) · 9000 (TCP/UDP)',
    specs: '4+ vCPU · 16 GB RAM · 1 TB+ NVMe SSD',
    endpointPlaceholder: 'https://archive.your-community-domain.org/rpc',
    labelPlaceholder: 'e.g. Europe Archive Node #1',
  },
};

type SetupGuideRole = CommunityNodeType | 'rpc_explorer';

const NODE_TYPE_LIST: CommunityNodeType[] = [
  'public_rpc',
  'explorer',
  'full_node',
  'backup_archive',
];

const SCHEDULE_PERIODS = [0, 1, 2, 5, 10, 20, 33, 50, 75, 99];
const DEFAULT_GENESIS_TS_SEC = 1798110001;

const LOCAL_ONLY_HOSTS = new Set([
  'localhost',
]);

function bytesToHex(bytes: Uint8Array): string {
  let out = '0x';
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, '0');
  }
  return out;
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, '');
  if (clean.length % 2 !== 0 || !/^[0-9a-fA-F]*$/.test(clean)) {
    throw new Error('Invalid hex string');
  }
  const arr = new Uint8Array(clean.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

function formatHmxCompact(num: number, maxDec = 2): string {
  if (!Number.isFinite(num)) return '0';
  if (num >= 1_000_000_000) return `${(num / 1_000_000_000).toFixed(3)}B`;
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
  return num.toLocaleString('en-US', { maximumFractionDigits: maxDec });
}

function buildRegisterMessage(params: {
  chainId: number;
  nodeType: string;
  label: string;
  endpointUrl: string;
  operatorAddress: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Community Infrastructure Registration',
    `Chain ID: ${params.chainId}`,
    `Node Type: ${params.nodeType}`,
    `Label: ${params.label}`,
    `Endpoint: ${params.endpointUrl}`,
    `Operator: ${params.operatorAddress.toLowerCase()}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

function buildDeleteMessage(params: { chainId: number; id: string; issuedAt: number }): string {
  return [
    'HIMEX Smart Chain Community Infrastructure Remove',
    `Chain ID: ${params.chainId}`,
    `Node ID: ${params.id}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

function buildDistributeMessage(params: {
  chainId: number;
  amountHmx: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Community Pool Distribution',
    `Chain ID: ${params.chainId}`,
    `Amount HMX: ${params.amountHmx}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

function buildLocalPoolSummary(): CommunityPoolSummary {
  const nowSec = Math.floor(Date.now() / 1000);
  const elapsedSec = Math.max(0, nowSec - DEFAULT_GENESIS_TS_SEC);
  const elapsedDays = Math.floor(elapsedSec / 86_400);
  const periodSec = EMISSION_300Y_CONFIG.halvingYears * 365 * 86_400;
  const currentPeriod = Math.min(
    EMISSION_300Y_CONFIG.totalEras - 1,
    Math.floor(elapsedSec / periodSec)
  );
  const emission = computePoolEmission(EMISSION_300Y_CONFIG.communityPoolCapHmx, currentPeriod);
  return {
    poolCapHmx: EMISSION_300Y_CONFIG.communityPoolCapHmx,
    distributedHmx: 0,
    remainingHmx: EMISSION_300Y_CONFIG.communityPoolCapHmx,
    currentPeriod: emission.period,
    periodYearsLabel: emission.yearsLabel,
    periodBudgetHmx: emission.budgetHmx,
    dailyBudgetHmx: emission.perDayHmx,
    perBlockRewardHmx: emission.perBlockHmx,
    txRequiredPerBlock: computeRequiredTxPerBlock(elapsedDays),
    elapsedDays,
    genesisTimestampSec: DEFAULT_GENESIS_TS_SEC,
    activeNodeCount: 0,
  };
}

function CopyButton({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    void navigator.clipboard?.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <button
      type="button"
      onClick={handleCopy}
      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}

function getSetupSnippet(role: SetupGuideRole, bootstrap: CommunityBootstrapInfo | null): string {
  const bootExports = [
    bootstrap?.gethEnode ? `export PRIMARY_GETH_ENODE="${bootstrap.gethEnode}"` : null,
    bootstrap?.beaconEnr ? `export PRIMARY_BEACON_BOOTNODE="${bootstrap.beaconEnr}"` : null,
  ]
    .filter(Boolean)
    .join('\n');
  const bootBlock = bootExports ? `${bootExports}\n\n` : '';

  const baseClone = `# 1. Clone repo on Ubuntu 24.04 VPS (NO validator keys needed — zero slashing risk)
git clone https://github.com/dinobandhut/HIMEX-Smart-Chain.git
cd HIMEX-Smart-Chain

`;

  if (role === 'rpc_explorer') {
    return `${baseClone}# 2. Launch BOTH Public RPC + Explorer Indexer API on one server
#    Auto-creates data/jwt/jwtsecret, strong Postgres password & ADMIN_API_JWT_SECRET
${bootBlock}bash deploy/community/setup-community-node.sh rpc+explorer

# 3. Put Nginx + Let's Encrypt HTTPS in front (ports 8545 -> /rpc, 4000 -> /api/)
sudo cp deploy/community/nginx-community.conf /etc/nginx/sites-available/himex-community.conf
sudo ln -s /etc/nginx/sites-available/himex-community.conf /etc/nginx/sites-enabled/
# Edit server_name to your domains, then:
sudo certbot --nginx -d rpc.your-domain.org -d explorer.your-domain.org

# 4. Register BOTH URLs below (one as Public RPC Server, one as Explorer Server)`;
  }
  if (role === 'public_rpc') {
    return `${baseClone}# 2. Launch Public RPC Node (Geth snap + Lighthouse Beacon, Chain ID 810161)
${bootBlock}bash deploy/community/setup-community-node.sh rpc

# 3. Verify local RPC responds with 0xc5cb1 (810161)
curl -s -X POST http://127.0.0.1:8545 -H 'Content-Type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_chainId","params":[]}'

# 4. Expose HTTPS /rpc via deploy/community/nginx-community.conf + certbot
#    Then register https://rpc.your-domain.org/rpc below`;
  }
  if (role === 'explorer') {
    return `${baseClone}# 2. Launch Explorer Server (Geth + Beacon + PostgreSQL + Explorer API)
#    Uses exact backend env vars: GETH_HTTP_RPC_URL, LIGHTHOUSE_BEACON_API_URL, INDEXER_ENABLED=true
${bootBlock}bash deploy/community/setup-community-node.sh explorer

# 3. Verify Explorer API returns chainId: 810161
curl -s http://127.0.0.1:4000/api/v1/stats

# 4. Expose HTTPS /api/ via deploy/community/nginx-community.conf + certbot
#    Then register https://explorer.your-domain.org below`;
  }
  if (role === 'backup_archive') {
    return `${baseClone}# 2. Launch Backup & Archive Node (--syncmode=full --gcmode=archive on port 8555)
#    Auto-prober checks eth_getBalance(owner, 0x0) to verify genuine historical archive state
${bootBlock}bash deploy/community/setup-community-node.sh archive

# 3. Verify block #0 historical state lookup succeeds
curl -s -X POST http://127.0.0.1:8555 -H 'Content-Type: application/json' \\
  -d '{"jsonrpc":"2.0","id":1,"method":"eth_getBalance","params":["0x3f48248ffe235a5205d1d781fb6c852c71fc1556","0x0"]}'

# 4. Point Nginx /rpc to http://127.0.0.1:8555/ and enable HTTPS via certbot
#    Then register https://archive.your-domain.org/rpc below`;
  }
  return `${baseClone}# 2. Launch Community Full Node (Geth + Lighthouse Beacon, strengthens P2P mesh)
${bootBlock}bash deploy/community/setup-community-node.sh full

# 3. Expose HTTPS /rpc via deploy/community/nginx-community.conf + certbot
#    (Required so the network auto-monitor can verify your uptime & sync status)
#    Then register https://node.your-domain.org/rpc below`;
}

const HYBRID_TLS_NGINX_SNIPPET = `# Nginx / OpenSSL 3.5+ Post-Quantum Hybrid TLS 1.3 Config
# Protects RPC & Explorer traffic from "Harvest Now, Decrypt Later" attacks
ssl_protocols TLSv1.3;
ssl_ecdh_curve X25519MLKEM768:X25519:prime256v1;
ssl_prefer_server_ciphers off;
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Content-Type-Options "nosniff" always;`;

const SYNC_STATUS_LABEL: Record<CommunityNodeRecord['syncStatus'], { text: string; className: string }> = {
  synced: { text: 'Synced', className: 'text-emerald-700 font-semibold' },
  syncing: { text: 'Syncing', className: 'text-amber-700 font-semibold' },
  offline: { text: 'Offline', className: 'text-red-700 font-semibold' },
  wrong_chain: { text: 'Wrong Chain', className: 'text-red-700 font-semibold' },
  unknown: { text: 'Pending Probe', className: 'text-slate-500' },
};

export function CommunityInfrastructureView({
  client,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  isChainOwner,
  onOpenWalletModal,
  onSwitchToTataChain,
  onNavigate,
}: CommunityInfrastructureViewProps) {
  const [activeTab, setActiveTab] = useState<InfraTab>('overview');
  const [selectedSetupType, setSelectedSetupType] = useState<SetupGuideRole>('public_rpc');

  // Pool, Bootstrap & Registered Community Nodes
  const [nodes, setNodes] = useState<CommunityNodeRecord[]>([]);
  const [bootstrapInfo, setBootstrapInfo] = useState<CommunityBootstrapInfo | null>(null);
  const [pool, setPool] = useState<CommunityPoolSummary>(() => buildLocalPoolSummary());
  const [backendLive, setBackendLive] = useState<boolean>(false);
  const [loadingNodes, setLoadingNodes] = useState<boolean>(false);
  const [probingId, setProbingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [nodeStatusMsg, setNodeStatusMsg] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);

  // Tx Requirement Calculator
  const [calcDays, setCalcDays] = useState<number>(0);

  // Registration Form
  const [regType, setRegType] = useState<CommunityNodeType>('public_rpc');
  const [regLabel, setRegLabel] = useState('');
  const [regEndpoint, setRegEndpoint] = useState('');
  const [regRegion, setRegRegion] = useState('Asia');
  const [regPqHash, setRegPqHash] = useState('');
  const [regSubmitting, setRegSubmitting] = useState(false);

  // Owner Distribution Form
  const [distAmount, setDistAmount] = useState('');
  const [distSubmitting, setDistSubmitting] = useState(false);

  // Live Quantum Lab (NIST FIPS 204 ML-DSA-65 / Dilithium3)
  const [pqPubHex, setPqPubHex] = useState('');
  const [pqSecHex, setPqSecHex] = useState('');
  const [pqPubHash, setPqPubHash] = useState('');
  const [pqMsg, setPqMsg] = useState('HIMEX Smart Chain Post-Quantum Authorization #1');
  const [pqSigHex, setPqSigHex] = useState('');
  const [pqVerifyResult, setPqVerifyResult] = useState<null | boolean>(null);
  const [pqBusy, setPqBusy] = useState(false);
  const [pqNotice, setPqNotice] = useState<string | null>(null);

  const loadCommunityData = useCallback(async () => {
    setLoadingNodes(true);
    try {
      const [nodesRes, bootRes] = await Promise.all([
        client.getCommunityNodes(),
        client.getCommunityBootstrap().catch(() => null),
      ]);
      setNodes(Array.isArray(nodesRes.nodes) ? nodesRes.nodes : []);
      if (nodesRes.pool) setPool(nodesRes.pool);
      if (bootRes) setBootstrapInfo(bootRes);
      setBackendLive(true);
    } catch {
      setBackendLive(false);
      setPool(buildLocalPoolSummary());
    } finally {
      setLoadingNodes(false);
    }
  }, [client]);

  useEffect(() => {
    void loadCommunityData();
  }, [loadCommunityData]);

  const totalScore = useMemo(
    () =>
      nodes
        .filter((n) => n.syncStatus === 'synced' || n.syncStatus === 'syncing')
        .reduce((acc, n) => acc + Math.max(0, n.performanceScore), 0),
    [nodes]
  );

  const remainingPct = useMemo(() => {
    if (pool.poolCapHmx <= 0) return 0;
    return Math.max(0, Math.min(100, (pool.remainingHmx / pool.poolCapHmx) * 100));
  }, [pool]);

  const distributedPct = useMemo(() => Math.max(0, 100 - remainingPct), [remainingPct]);

  const handleRegisterNode = async (e: React.FormEvent) => {
    e.preventDefault();
    setNodeStatusMsg(null);

    if (!walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      return;
    }

    const label = regLabel.trim();
    const endpoint = regEndpoint.trim().replace(/\/+$/, '');
    const region = regRegion.trim() || 'Global';
    const pqHashTrim = regPqHash.trim();

    if (!label) {
      setNodeStatusMsg({ kind: 'err', text: 'Enter a server display name.' });
      return;
    }
    let parsed: URL;
    try {
      parsed = new URL(endpoint);
    } catch {
      setNodeStatusMsg({ kind: 'err', text: 'Enter a valid https:// or http:// server URL.' });
      return;
    }
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      setNodeStatusMsg({ kind: 'err', text: 'Only https:// and http:// endpoints are allowed.' });
      return;
    }
    const host = parsed.hostname.toLowerCase();
    if (
      LOCAL_ONLY_HOSTS.has(host) ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.endsWith('.localhost')
    ) {
      setNodeStatusMsg({
        kind: 'err',
        text: 'Local and internal hosts are not eligible for the Community 3B reward pool.',
      });
      return;
    }
    if (pqHashTrim && !/^0x[0-9a-fA-F]{64}$/.test(pqHashTrim)) {
      setNodeStatusMsg({
        kind: 'err',
        text: 'Post-quantum public key hash must be a 32-byte hex string (0x + 64 hex chars).',
      });
      return;
    }

    setRegSubmitting(true);
    try {
      if (!isTataNetwork) {
        await onSwitchToTataChain();
      }
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const issuedAt = Date.now();
      const message = buildRegisterMessage({
        chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
        nodeType: regType,
        label,
        endpointUrl: endpoint,
        operatorAddress: walletAccount,
        issuedAt,
      });
      const signature = await signer.signMessage(message);
      const res = await client.registerCommunityNode({
        nodeType: regType,
        label,
        endpointUrl: endpoint,
        operatorAddress: walletAccount,
        region,
        pqPublicKeyHash: pqHashTrim || undefined,
        issuedAt,
        signature,
      });
      setNodeStatusMsg({
        kind: 'ok',
        text: `Registered "${label}" (${res.probeDetail}).`,
      });
      setRegLabel('');
      setRegEndpoint('');
      await loadCommunityData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setNodeStatusMsg({
        kind: 'err',
        text: backendLive
          ? msg
          : 'Backend API needs the latest update deployed on your VPS to save community nodes.',
      });
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleProbeNode = async (id: string) => {
    setProbingId(id);
    setNodeStatusMsg(null);
    try {
      const res = await client.probeCommunityNode(id);
      setNodeStatusMsg({ kind: 'info', text: `Health probe result: ${res.probeDetail}` });
      await loadCommunityData();
    } catch (err) {
      setNodeStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Probe failed.',
      });
    } finally {
      setProbingId(null);
    }
  };

  const handleDeleteNode = async (id: string) => {
    if (!walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setDeletingId(id);
    setNodeStatusMsg(null);
    try {
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const issuedAt = Date.now();
      const message = buildDeleteMessage({
        chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
        id,
        issuedAt,
      });
      const signature = await signer.signMessage(message);
      await client.deleteCommunityNode(id, { issuedAt, signature });
      setConfirmDeleteId(null);
      setNodeStatusMsg({ kind: 'ok', text: 'Community server removed.' });
      await loadCommunityData();
    } catch (err) {
      setNodeStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Remove failed.',
      });
    } finally {
      setDeletingId(null);
    }
  };

  const handleDistribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isChainOwner || !walletAccount || !activeProvider) return;
    const cleanAmt = distAmount.trim();
    const numeric = Number(cleanAmt);
    if (!Number.isFinite(numeric) || numeric <= 0) {
      setNodeStatusMsg({ kind: 'err', text: 'Enter a valid HMX distribution amount greater than 0.' });
      return;
    }
    setDistSubmitting(true);
    setNodeStatusMsg(null);
    try {
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const issuedAt = Date.now();
      const message = buildDistributeMessage({
        chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
        amountHmx: cleanAmt,
        issuedAt,
      });
      const signature = await signer.signMessage(message);
      const res = await client.distributeCommunityPool({
        amountHmx: cleanAmt,
        issuedAt,
        signature,
      });
      setNodes(res.nodes);
      setPool(res.pool);
      setDistAmount('');
      setNodeStatusMsg({
        kind: 'ok',
        text: `Distributed ${res.distributedHmx.toLocaleString('en-US', { maximumFractionDigits: 4 })} HMX across ${res.eligibleCount} eligible community server(s). Remaining pool decreased.`,
      });
    } catch (err) {
      setNodeStatusMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Distribution failed.',
      });
    } finally {
      setDistSubmitting(false);
    }
  };

  // Quantum ML-DSA-65 actions (100% browser-local; keys never sent over network)
  const handleGeneratePqKey = () => {
    setPqBusy(true);
    setPqNotice(null);
    setPqVerifyResult(null);
    setPqSigHex('');
    window.setTimeout(() => {
      try {
        const kp = ml_dsa65.keygen();
        const pubHex = bytesToHex(kp.publicKey);
        const secHex = bytesToHex(kp.secretKey);
        const commitment = keccak256(kp.publicKey);
        setPqPubHex(pubHex);
        setPqSecHex(secHex);
        setPqPubHash(commitment);
        setPqNotice(
          `Generated ML-DSA-65 keypair locally (Public: ${kp.publicKey.length} bytes, Secret: ${kp.secretKey.length} bytes). Secret key stays strictly in your browser.`
        );
      } catch (err) {
        setPqNotice(err instanceof Error ? err.message : 'Failed to generate ML-DSA-65 keypair.');
      } finally {
        setPqBusy(false);
      }
    }, 20);
  };

  const handleSignPq = () => {
    if (!pqSecHex) return;
    setPqBusy(true);
    setPqVerifyResult(null);
    window.setTimeout(() => {
      try {
        const msgBytes = new TextEncoder().encode(pqMsg);
        const sig = ml_dsa65.sign(msgBytes, hexToBytes(pqSecHex));
        setPqSigHex(bytesToHex(sig));
        setPqNotice(`Signed message with ML-DSA-65 (${sig.length} bytes post-quantum signature).`);
      } catch (err) {
        setPqNotice(err instanceof Error ? err.message : 'Signing failed.');
      } finally {
        setPqBusy(false);
      }
    }, 20);
  };

  const handleVerifyPq = () => {
    if (!pqPubHex || !pqSigHex) return;
    setPqBusy(true);
    window.setTimeout(() => {
      try {
        const msgBytes = new TextEncoder().encode(pqMsg);
        const ok = ml_dsa65.verify(hexToBytes(pqSigHex), msgBytes, hexToBytes(pqPubHex));
        setPqVerifyResult(ok);
      } catch {
        setPqVerifyResult(false);
      } finally {
        setPqBusy(false);
      }
    }, 20);
  };

  const downloadJsonFile = (filename: string, data: object) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const calcTxReq = computeRequiredTxPerBlock(calcDays);
  const calcYears = (calcDays / 365).toFixed(1);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Community Infrastructure
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-600">
              300-year decentralized server rewards (3B Community + 4B Validator + 3B Mining = 10B HMX) · Post-Quantum ML-DSA-65 Shield
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => void loadCommunityData()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingNodes ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ['overview', 'Overview & 300Y Pools', Activity],
            ['connect', 'Connect & Register Node', HardDrive],
            ['governance', 'Governance, Fees & Server', Gavel],
            ['quantum', 'Quantum Security Shield', ShieldCheck],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === key
                ? 'bg-slate-900 text-white'
                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW & 300-YEAR 3-POOL TOKENOMICS */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Live Decaying 3B Pool KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Remaining Community Pool</div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {formatHmxCompact(pool.remainingHmx, 2)} HMX
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Distributed: {formatHmxCompact(pool.distributedHmx, 2)} · {remainingPct.toFixed(2)}% left
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">
                Current Period #{pool.currentPeriod} ({pool.periodYearsLabel})
              </div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-teal-800">
                {pool.perBlockRewardHmx.toFixed(4)} HMX
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Per 12s block · {formatHmxCompact(pool.dailyBudgetHmx, 0)} HMX/day
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Verified Public Servers</div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {nodes.length}
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Synced: {pool.activeNodeCount} · Equal scoring for all operators
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <div className="text-xs font-medium text-slate-500">Block Tx Requirement (Today)</div>
              <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
                {pool.txRequiredPerBlock.toLocaleString('en-US')} tx/block
              </div>
              <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
                Day {pool.elapsedDays.toLocaleString('en-US')} · +1 every 10 days
              </div>
            </div>
          </div>

          {/* 10B Fixed Supply 3-Pool Allocation */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  300-Year Fixed 10 Billion HMX Model (3 Pools · Zero Extra Minting)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Formula: R(n) = R₀ × 0.90ⁿ (n = 0–99) · Rewards decrease 10% every 3 years across 100 periods (300 years).
                </p>
              </div>
              <div className="text-xs font-mono font-semibold text-slate-800">
                Total Cap: 10,000,000,000 HMX
              </div>
            </div>

            {/* Horizontal Allocation Bar */}
            <div className="w-full h-4 rounded overflow-hidden flex bg-slate-100 border border-slate-200">
              <div className="h-full bg-teal-700" style={{ width: '30%' }} title="Community RPC & Explorer: 3B HMX (30%)" />
              <div className="h-full bg-slate-900" style={{ width: '40%' }} title="Validator: 4B HMX (40%)" />
              <div className="h-full bg-emerald-600" style={{ width: '30%' }} title="Mining: 3B HMX (30%)" />
            </div>

            {/* Decaying 3B Progress Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-700">Community 3B Pool Decay Progress</span>
                <span className="font-mono text-slate-600 tabular-nums">
                  {distributedPct.toFixed(4)}% distributed · {remainingPct.toFixed(4)}% remaining
                </span>
              </div>
              <div className="w-full h-2 rounded bg-slate-100 overflow-hidden">
                <div className="h-full bg-teal-700 transition-all" style={{ width: `${Math.max(0.2, distributedPct)}%` }} />
              </div>
            </div>

            {/* 3 Pool Cards */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 pt-1">
              {/* Pool 1: Community RPC & Explorer 3B */}
              <div className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">1. Community RPC &amp; Explorer</span>
                    <span className="text-xs font-mono font-semibold text-teal-700">30%</span>
                  </div>
                  <div className="text-xl font-mono font-bold tabular-nums text-slate-900">
                    3,000,000,000 HMX
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Open equally to <strong className="text-slate-900">all public operators (including the owner&apos;s RPC &amp; Explorer servers)</strong> running Public RPC Servers, Explorer Servers, Community Full Nodes, and Backup &amp; Archive Nodes.
                  </p>
                  <ul className="text-xs text-slate-600 space-y-1 pt-1">
                    <li>· Server Uptime: <span className="font-mono font-medium text-slate-900">35%</span></li>
                    <li>· Sync Status: <span className="font-mono font-medium text-slate-900">25%</span></li>
                    <li>· Performance &amp; Latency: <span className="font-mono font-medium text-slate-900">20%</span></li>
                    <li>· User Request Service: <span className="font-mono font-medium text-slate-900">20%</span></li>
                  </ul>
                  <div className="text-[11px] font-mono text-slate-500 pt-1">
                    Period 0: 38.0528 HMX/block · Year 300: 0.001123 HMX/block
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('connect')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
                >
                  <span>Connect Server &amp; Register</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Pool 2: Validator 4B */}
              <div className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">2. Validator Pool</span>
                    <span className="text-xs font-mono font-semibold text-slate-800">40%</span>
                  </div>
                  <div className="text-xl font-mono font-bold tabular-nums text-slate-900">
                    4,000,000,000 HMX
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Rewards eligible Proof-of-Stake validators for block creation, verification, transaction validation, staking commitment, and consensus finality security.
                  </p>
                  <ul className="text-xs text-slate-600 space-y-1 pt-1">
                    <li>· Block creation &amp; attestation verification</li>
                    <li>· Transaction validation &amp; finality</li>
                    <li>· Minimum staking &amp; slashing accountability</li>
                    <li>· Continuous 300-year decaying payouts</li>
                  </ul>
                  <div className="text-[11px] font-mono text-slate-500 pt-1">
                    Period 0: 50.7370 HMX/block · Year 300: 0.001497 HMX/block
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('validators')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
                >
                  <Shield className="w-3.5 h-3.5" />
                  <span>Open Validators</span>
                </button>
              </div>

              {/* Pool 3: Mining 3B */}
              <div className="border border-slate-200 rounded-lg p-4 flex flex-col justify-between space-y-4">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">3. Mining Pool</span>
                    <span className="text-xs font-mono font-semibold text-emerald-700">30%</span>
                  </div>
                  <div className="text-xl font-mono font-bold tabular-nums text-slate-900">
                    3,000,000,000 HMX
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    Rewards miners and mining pools with automatic difficulty adjustment and gradual 10% reduction every 3 years. Zero coins can ever be minted outside the fixed cap.
                  </p>
                  <ul className="text-xs text-slate-600 space-y-1 pt-1">
                    <li>· Miner &amp; mining pool block rewards</li>
                    <li>· Dynamic difficulty adjustment</li>
                    <li>· Gradual 3-year decay (−10%/period)</li>
                    <li>· Strictly bounded fixed supply cap</li>
                  </ul>
                  <div className="text-[11px] font-mono text-slate-500 pt-1">
                    Period 0: 38.0528 HMX/block · Year 300: 0.001123 HMX/block
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('mining')}
                  className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
                >
                  <Pickaxe className="w-3.5 h-3.5" />
                  <span>Open Mine HMX</span>
                </button>
              </div>
            </div>

            <div className="text-xs text-slate-500 pt-2 border-t border-slate-100">
              Genesis Vault <span className="font-mono text-slate-700">0x0000...8101</span> is upgraded in <span className="font-mono text-slate-700">network/execution/genesis.json</span> to lock the exact 3-Pool split (3B Community + 3B Mining + 3,999,999,872 HMX Validator + 128 HMX Beacon stake = 10,000,000,000 HMX, 0 HMX owner premine).
            </div>
          </section>

          {/* Block Transaction Requirement Calculator */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Block Transaction Requirement (+1 tx/block every 10 days)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Formula: Required Tx/Block = 1 + floor(Elapsed Days / 10)
                </p>
              </div>
              <div className="font-mono text-sm font-semibold text-teal-800 tabular-nums">
                Day {calcDays.toLocaleString('en-US')} (Year {calcYears}) → {calcTxReq.toLocaleString('en-US')} txs/block
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <input
                type="range"
                min={0}
                max={109500}
                step={10}
                value={calcDays}
                onChange={(e) => setCalcDays(Number(e.target.value))}
                className="flex-1 accent-teal-700"
              />
              <input
                type="number"
                min={0}
                max={109500}
                value={calcDays}
                onChange={(e) => setCalcDays(Math.max(0, Math.min(109500, Number(e.target.value) || 0)))}
                className="w-32 px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 text-xs">
              {[
                { label: 'Day 0–9', days: 0, value: '1 tx/block' },
                { label: 'Day 10', days: 10, value: '2 txs/block' },
                { label: 'Year 1 (D365)', days: 365, value: '37 txs/block' },
                { label: 'Year 10', days: 3650, value: '366 txs/block' },
                { label: 'Year 100', days: 36500, value: '3,651 txs/block' },
                { label: 'Year 300', days: 109500, value: '10,951 txs/block' },
              ].map((m) => (
                <button
                  key={m.label}
                  type="button"
                  onClick={() => setCalcDays(m.days)}
                  className={`text-left p-3 rounded-md border transition-colors ${
                    calcDays === m.days
                      ? 'bg-teal-50 border-teal-600'
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div className="text-[11px] text-slate-500">{m.label}</div>
                  <div className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                    {m.value}
                  </div>
                </button>
              ))}
            </div>
          </section>

          {/* 300-Year Emission Schedule Table (All 3 Pools) */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                300-Year Decaying Emission Schedule (100 Periods · −10% every 3 Years)
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-4 py-2.5 font-medium">Period</th>
                    <th className="px-4 py-2.5 font-medium">Years</th>
                    <th className="px-4 py-2.5 font-medium text-right">Community 3B (3Y)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Validator 4B (3Y)</th>
                    <th className="px-4 py-2.5 font-medium text-right">Mining 3B (3Y)</th>
                    <th className="px-4 py-2.5 font-medium text-right">3B HMX/Block</th>
                    <th className="px-4 py-2.5 font-medium text-right">4B HMX/Block</th>
                    <th className="px-4 py-2.5 font-medium text-right">Tx Req/Block</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                  {SCHEDULE_PERIODS.map((n) => {
                    const p3 = computePoolEmission(EMISSION_300Y_CONFIG.communityPoolCapHmx, n);
                    const p4 = computePoolEmission(EMISSION_300Y_CONFIG.validatorPoolCapHmx, n);
                    const dayEnd = (n + 1) * 3 * 365;
                    const txReq = computeRequiredTxPerBlock(n === 0 ? 0 : dayEnd - 3 * 365);
                    return (
                      <tr key={n} className={`hover:bg-slate-50 ${n === pool.currentPeriod ? 'bg-teal-50/60' : ''}`}>
                        <td className="px-4 py-2 text-slate-600">#{n}</td>
                        <td className="px-4 py-2 text-slate-900">{p3.yearsLabel}</td>
                        <td className="px-4 py-2 text-right text-teal-800">{formatHmxCompact(p3.budgetHmx, 2)}</td>
                        <td className="px-4 py-2 text-right text-slate-900">{formatHmxCompact(p4.budgetHmx, 2)}</td>
                        <td className="px-4 py-2 text-right text-emerald-800">{formatHmxCompact(p3.budgetHmx, 2)}</td>
                        <td className="px-4 py-2 text-right text-teal-700">{p3.perBlockHmx.toFixed(n >= 50 ? 6 : 4)}</td>
                        <td className="px-4 py-2 text-right text-slate-700">{p4.perBlockHmx.toFixed(n >= 50 ? 6 : 4)}</td>
                        <td className="px-4 py-2 text-right text-slate-900">{txReq.toLocaleString('en-US')}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: CONNECT & REGISTER COMMUNITY SERVER */}
      {activeTab === 'connect' && (
        <div className="space-y-6">
          {/* Connection Parameters */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <h2 className="text-base font-semibold text-slate-900">
              Required Network Connection Details (For External Operators)
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
              {[
                { label: 'Chain ID / Network ID', value: `${TATA_CHAIN_CONFIG.chainIdDecimal} (${TATA_CHAIN_CONFIG.chainIdHex})` },
                { label: 'Reference RPC Endpoint', value: TATA_CHAIN_CONFIG.rpcUrl },
                { label: 'Reference Block Explorer', value: TATA_CHAIN_CONFIG.explorerUrl },
                { label: 'Geth P2P Port', value: '30303 (TCP & UDP)' },
                { label: 'Lighthouse Beacon P2P Port', value: '9000 (TCP & UDP)' },
                { label: 'Compose File', value: 'docker-compose.community.yml' },
                ...(bootstrapInfo?.gethEnode
                  ? [{ label: 'Live Geth Bootnode (enode)', value: bootstrapInfo.gethEnode }]
                  : []),
                ...(bootstrapInfo?.beaconEnr
                  ? [{ label: 'Live Beacon Bootnode (ENR)', value: bootstrapInfo.beaconEnr }]
                  : []),
              ].map((item) => (
                <div key={item.label} className="bg-slate-50 border border-slate-200 rounded-md p-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] text-slate-500">{item.label}</div>
                    <div className="font-mono font-medium text-slate-900 truncate">{item.value}</div>
                  </div>
                  <CopyButton value={item.value} label="Copy" />
                </div>
              ))}
            </div>
            <div className="text-xs text-slate-500">
              Operators can run any single role, combine <span className="font-mono text-slate-700">rpc+explorer</span> on one VPS, or run all 4 roles across separate servers and register each public HTTPS URL below. Registered servers are automatically health-checked every 5 minutes once the updated backend is live.
            </div>
          </section>

          {/* Node Setup Commands */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Server Setup Commands &amp; Hardware Guide
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Select a community infrastructure role to copy its ready-to-run configuration.
                </p>
              </div>
              <a
                href="https://github.com/dinobandhut/HIMEX-Smart-Chain"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 hover:underline whitespace-nowrap"
              >
                <span>Open Node Repository</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="flex flex-wrap gap-2">
              {NODE_TYPE_LIST.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => {
                    setSelectedSetupType(t);
                    setRegType(t);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                    selectedSetupType === t
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {NODE_TYPE_META[t].shortLabel}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedSetupType('rpc_explorer')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                  selectedSetupType === 'rpc_explorer'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                RPC + Explorer (Combined)
              </button>
            </div>

            <div className="text-xs text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
              <span>
                <strong className="text-slate-900">Specs:</strong>{' '}
                {selectedSetupType === 'rpc_explorer'
                  ? '4–8 vCPU · 12–16 GB RAM · 500 GB NVMe SSD'
                  : NODE_TYPE_META[selectedSetupType].specs}
              </span>
              <span>·</span>
              <span>
                <strong className="text-slate-900">Ports:</strong>{' '}
                {selectedSetupType === 'rpc_explorer'
                  ? '443 (HTTPS) · 30303 (TCP/UDP) · 9000 (TCP/UDP)'
                  : NODE_TYPE_META[selectedSetupType].ports}
              </span>
            </div>

            <div className="relative bg-slate-900 text-slate-100 rounded-md p-4 overflow-x-auto">
              <div className="absolute top-2.5 right-2.5">
                <CopyButton value={getSetupSnippet(selectedSetupType, bootstrapInfo)} label="Copy Setup" />
              </div>
              <pre className="text-xs font-mono leading-relaxed pr-24 whitespace-pre">
                {getSetupSnippet(selectedSetupType, bootstrapInfo)}
              </pre>
            </div>
          </section>

          {/* Status Feedback */}
          {nodeStatusMsg && (
            <div
              className={`px-4 py-3 rounded-md border text-xs ${
                nodeStatusMsg.kind === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : nodeStatusMsg.kind === 'err'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {nodeStatusMsg.text}
            </div>
          )}

          <CommunityDistributorCard
            walletAccount={walletAccount}
            activeProvider={activeProvider}
            isReadOnly={isReadOnly}
            isTataNetwork={isTataNetwork}
            onOpenWalletModal={onOpenWalletModal}
            onSwitchToTataChain={onSwitchToTataChain}
          />

          {/* Register External Server Form */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Register Your Community Server (All Public Operators)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Requires a wallet signature (EIP-191). All verified public RPC/Explorer nodes earn under the same scoring rules; localhost and private IPs are automatically rejected.
              </p>
            </div>

            {!backendLive && (
              <div className="bg-amber-50 border border-amber-200 rounded-md px-4 py-2.5 text-xs text-amber-900">
                The live Explorer API does not yet have the updated <span className="font-mono">/api/v1/community-nodes</span> endpoint active. Redeploy your backend container on the VPS to enable live registration and payout tracking.
              </div>
            )}

            <form onSubmit={handleRegisterNode} className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Server Role</label>
                <select
                  value={regType}
                  onChange={(e) => setRegType(e.target.value as CommunityNodeType)}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                >
                  {NODE_TYPE_LIST.map((t) => (
                    <option key={t} value={t}>
                      {NODE_TYPE_META[t].label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Server Name / Label</label>
                <input
                  type="text"
                  required
                  maxLength={80}
                  value={regLabel}
                  onChange={(e) => setRegLabel(e.target.value)}
                  placeholder={NODE_TYPE_META[regType].labelPlaceholder}
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Public Endpoint URL</label>
                <input
                  type="url"
                  required
                  maxLength={300}
                  value={regEndpoint}
                  onChange={(e) => setRegEndpoint(e.target.value)}
                  placeholder={NODE_TYPE_META[regType].endpointPlaceholder}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Region</label>
                <input
                  type="text"
                  maxLength={64}
                  value={regRegion}
                  onChange={(e) => setRegRegion(e.target.value)}
                  placeholder="e.g. Asia, Europe, US-East"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Optional Post-Quantum ML-DSA-65 Key Commitment Hash (0x... 66 chars)
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    maxLength={66}
                    value={regPqHash}
                    onChange={(e) => setRegPqHash(e.target.value)}
                    placeholder="Generate in the Quantum Security Shield tab or paste 0x..."
                    className="flex-1 min-w-[220px] px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                  <button
                    type="button"
                    onClick={() => setActiveTab('quantum')}
                    className="px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap"
                  >
                    Generate ML-DSA-65 Key
                  </button>
                </div>
              </div>

              <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-slate-500">
                  {walletAccount
                    ? `Operator wallet: ${shortHash(walletAccount, 8, 6)}${isChainOwner ? ' (Owner — equal pool rules)' : ''}`
                    : 'Connect any wallet to sign registration.'}
                </span>
                <button
                  type="submit"
                  disabled={regSubmitting}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{regSubmitting ? 'Signing & Registering...' : 'Sign & Register Server'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Owner-Only Reward Distribution Panel */}
          {isChainOwner && (
            <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Owner Pool Payout Accounting (Reduces Remaining 3B Pool)
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Distribute rewards proportionally to synced external community nodes by their performance score (Uptime 35% · Sync 25% · Latency 20% · Service 20%).
                </p>
              </div>
              <form onSubmit={handleDistribute} className="flex flex-wrap items-end gap-3">
                <div className="flex-1 min-w-[200px]">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Amount to Distribute (HMX · Max {pool.remainingHmx.toLocaleString('en-US', { maximumFractionDigits: 2 })})
                  </label>
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    required
                    value={distAmount}
                    onChange={(e) => setDistAmount(e.target.value)}
                    placeholder={`e.g. ${Math.round(pool.dailyBudgetHmx)}`}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <button
                  type="submit"
                  disabled={distSubmitting || nodes.length === 0}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  {distSubmitting ? 'Recording Payout...' : 'Sign & Distribute Rewards'}
                </button>
              </form>
            </section>
          )}

          {/* Registered Community Nodes Table */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Registered Community Servers ({nodes.length})
              </h2>
              <span className="text-xs font-mono text-slate-500">
                Daily Pool Budget: {formatHmxCompact(pool.dailyBudgetHmx, 2)} HMX/day
              </span>
            </div>

            {nodes.length === 0 ? (
              <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
                No external community servers registered yet. Operators can connect their Public RPC, Explorer, Full Node, or Backup &amp; Archive Node using the setup commands above.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Server</th>
                      <th className="px-4 py-2.5 font-medium">Role &amp; Region</th>
                      <th className="px-4 py-2.5 font-medium">Sync</th>
                      <th className="px-4 py-2.5 font-medium text-right">Uptime</th>
                      <th className="px-4 py-2.5 font-medium text-right">Latency</th>
                      <th className="px-4 py-2.5 font-medium text-right">Score</th>
                      <th className="px-4 py-2.5 font-medium text-right">Est. Daily HMX</th>
                      <th className="px-4 py-2.5 font-medium text-right">Total Paid</th>
                      <th className="px-4 py-2.5 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                    {nodes.map((node) => {
                      const statusMeta = SYNC_STATUS_LABEL[node.syncStatus] ?? SYNC_STATUS_LABEL.unknown;
                      const estShare =
                        totalScore > 0 && (node.syncStatus === 'synced' || node.syncStatus === 'syncing')
                          ? (pool.dailyBudgetHmx * node.performanceScore) / totalScore
                          : 0;
                      const canRemove =
                        isChainOwner ||
                        (walletAccount &&
                          !isReadOnly &&
                          walletAccount.toLowerCase() === node.operatorAddress.toLowerCase());
                      return (
                        <tr key={node.id} className="hover:bg-slate-50">
                          <td className="px-4 py-3 font-sans">
                            <div className="font-medium text-slate-900">{node.label}</div>
                            <div className="text-[11px] font-mono text-slate-500 break-all">{node.endpointUrl}</div>
                            {node.pqPublicKeyHash && (
                              <div className="text-[10px] font-mono text-teal-700 mt-0.5">
                                PQ Key: {shortHash(node.pqPublicKeyHash, 8, 6)}
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-sans text-slate-700">
                            <div>{NODE_TYPE_META[node.nodeType]?.shortLabel ?? node.nodeType}</div>
                            <div className="text-[11px] text-slate-500">{node.region}</div>
                          </td>
                          <td className="px-4 py-3 font-sans">
                            <span className={statusMeta.className}>{statusMeta.text}</span>
                            {node.syncedBlock !== null && (
                              <div className="text-[10px] font-mono text-slate-500">#{node.syncedBlock}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-800">{node.uptimePct.toFixed(1)}%</td>
                          <td className="px-4 py-3 text-right text-slate-700">
                            {node.latencyMs !== null ? `${node.latencyMs}ms` : '—'}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold text-slate-900">
                            {node.performanceScore.toFixed(1)}
                          </td>
                          <td className="px-4 py-3 text-right text-teal-800">
                            {estShare > 0 ? formatHmxCompact(estShare, 2) : '0'}
                          </td>
                          <td className="px-4 py-3 text-right text-slate-700">
                            {formatHmxCompact(Number(node.totalRewardedHmx || 0), 2)}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center justify-end gap-1.5 font-sans">
                              <button
                                type="button"
                                disabled={probingId === node.id}
                                onClick={() => void handleProbeNode(node.id)}
                                className="px-2 py-1 text-[11px] font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded whitespace-nowrap"
                              >
                                {probingId === node.id ? 'Checking...' : 'Probe'}
                              </button>
                              {canRemove &&
                                (confirmDeleteId === node.id ? (
                                  <>
                                    <button
                                      type="button"
                                      disabled={deletingId === node.id}
                                      onClick={() => void handleDeleteNode(node.id)}
                                      className="px-2 py-1 text-[11px] font-medium text-white bg-red-700 hover:bg-red-800 rounded"
                                    >
                                      {deletingId === node.id ? '...' : 'Confirm'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(null)}
                                      className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-white border border-slate-200 rounded"
                                    >
                                      No
                                    </button>
                                  </>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(node.id)}
                                    aria-label={`Remove ${node.label}`}
                                    className="p-1 text-slate-400 hover:text-red-700 border border-slate-200 rounded bg-white"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: POST-QUANTUM SECURITY SHIELD */}
      {activeTab === 'quantum' && (
        <div className="space-y-6">
          {/* Honest 3-Layer Defense Overview */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  3-Layer Post-Quantum Defense Architecture
                </h2>
                <p className="text-xs text-slate-600 mt-0.5 leading-relaxed">
                  Standard Ethereum/EVM wallets use <span className="font-mono">secp256k1</span> ECDSA, which future fault-tolerant quantum computers (Shor&apos;s algorithm) could eventually break if public keys are exposed. HIMEX deploys real NIST-standardized post-quantum protections below while remaining transparent about what requires a future L1 consensus hard fork.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="border border-slate-200 rounded-md p-4 space-y-1.5">
                <div className="font-semibold text-slate-900">Layer 1 · Available Now (Vault &amp; Identity)</div>
                <div className="text-slate-600 leading-relaxed">
                  Real NIST FIPS 204 <strong>ML-DSA-65 (Dilithium3)</strong> key generation, signing &amp; verification below, plus <span className="font-mono">HimexQuantumShield.sol</span> hash-commitment commit-reveal vault with 7-day timelocked key rotation and Keccak-256 (Grover-resistant) hashing.
                </div>
              </div>
              <div className="border border-slate-200 rounded-md p-4 space-y-1.5">
                <div className="font-semibold text-slate-900">Layer 2 · Server Transport (Hybrid PQ-TLS)</div>
                <div className="text-slate-600 leading-relaxed">
                  Community RPC &amp; Explorer servers enable <strong>TLS 1.3 + X25519MLKEM768</strong> ({QUANTUM_SECURITY_CONFIG.kemAlgorithm}) to block &ldquo;Harvest Now, Decrypt Later&rdquo; surveillance of node traffic.
                </div>
              </div>
              <div className="border border-slate-200 rounded-md p-4 space-y-1.5">
                <div className="font-semibold text-slate-900">Layer 3 · Honest L1 Hard-Fork Roadmap</div>
                <div className="text-slate-600 leading-relaxed">
                  Full quantum immunity for ordinary MetaMask/EOA transactions requires a future Geth + Lighthouse protocol hard fork adding native <span className="font-mono">ML-DSA</span> / <span className="font-mono">SLH-DSA</span> signature verification directly in consensus.
                </div>
              </div>
            </div>
          </section>

          {/* Live NIST FIPS 204 ML-DSA-65 Key & Signature Lab */}
          <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Live NIST FIPS 204 ML-DSA-65 (Dilithium3) Key &amp; Signature Lab
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Keys are generated and signed 100% locally in your browser using <span className="font-mono">@noble/post-quantum</span>. Secret keys never leave your device.
                </p>
              </div>
              <button
                type="button"
                disabled={pqBusy}
                onClick={handleGeneratePqKey}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <KeyRound className="w-3.5 h-3.5" />
                <span>{pqBusy ? 'Working...' : pqPubHex ? 'Regenerate ML-DSA-65 Key' : 'Generate ML-DSA-65 Keypair'}</span>
              </button>
            </div>

            {pqNotice && (
              <div className="bg-slate-50 border border-slate-200 rounded-md px-4 py-2.5 text-xs text-slate-700">
                {pqNotice}
              </div>
            )}

            {pqPubHex && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-800">
                        Keccak-256 Commitment Hash (For On-Chain Vault / Node)
                      </span>
                      <CopyButton value={pqPubHash} label="Copy Hash" />
                    </div>
                    <div className="font-mono text-xs text-teal-800 break-all">{pqPubHash}</div>
                    <div className="pt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setRegPqHash(pqPubHash);
                          setActiveTab('connect');
                        }}
                        className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
                      >
                        Use in Node Registration
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadJsonFile('himex-mldsa65-public-commitment.json', {
                            algorithm: 'ML-DSA-65',
                            standard: 'NIST FIPS 204',
                            chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
                            commitmentHash: pqPubHash,
                            publicKeyHex: pqPubHex,
                            createdAt: new Date().toISOString(),
                          })
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Public Commitment JSON</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-amber-50 border border-amber-200 rounded-md p-4 space-y-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      <span>Local Secret Key Backup Warning</span>
                    </div>
                    <p className="text-xs text-amber-900 leading-relaxed">
                      This secret key ({QUANTUM_SECURITY_CONFIG.secretKeyBytes} bytes) is kept only in browser memory. If you plan to use this identity later, save an offline encrypted backup and never share it with anyone.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        downloadJsonFile('himex-mldsa65-PRIVATE-OFFLINE-BACKUP.json', {
                          warning: 'KEEP OFFLINE. NEVER SHARE THIS SECRET KEY.',
                          algorithm: 'ML-DSA-65',
                          chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
                          commitmentHash: pqPubHash,
                          publicKeyHex: pqPubHex,
                          secretKeyHex: pqSecHex,
                          createdAt: new Date().toISOString(),
                        })
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-amber-900 bg-white hover:bg-amber-100 border border-amber-300 rounded-md whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Secret Backup (Offline)</span>
                    </button>
                  </div>
                </div>

                {/* Sign & Verify Tester */}
                <div className="border-t border-slate-200 pt-4 space-y-3">
                  <div className="text-xs font-semibold text-slate-900">Test ML-DSA-65 Post-Quantum Sign &amp; Verify</div>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      value={pqMsg}
                      onChange={(e) => {
                        setPqMsg(e.target.value);
                        setPqVerifyResult(null);
                      }}
                      className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                    />
                    <button
                      type="button"
                      disabled={pqBusy}
                      onClick={handleSignPq}
                      className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
                    >
                      Sign Message
                    </button>
                    <button
                      type="button"
                      disabled={pqBusy || !pqSigHex}
                      onClick={handleVerifyPq}
                      className="px-4 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 disabled:opacity-50 border border-teal-200 rounded-md whitespace-nowrap"
                    >
                      Verify Signature
                    </button>
                  </div>

                  {pqSigHex && (
                    <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-slate-600">
                        <span>Signature ({QUANTUM_SECURITY_CONFIG.signatureBytes} bytes hex preview)</span>
                        <CopyButton value={pqSigHex} label="Copy Full Sig" />
                      </div>
                      <div className="font-mono text-[11px] text-slate-800 break-all">
                        {pqSigHex.slice(0, 220)}...{pqSigHex.slice(-48)}
                      </div>
                      {pqVerifyResult !== null && (
                        <div className={`text-xs font-semibold pt-1 ${pqVerifyResult ? 'text-emerald-700' : 'text-red-700'}`}>
                          {pqVerifyResult
                            ? 'VALID — Post-quantum ML-DSA-65 signature verified mathematically.'
                            : 'INVALID — Message or signature was modified.'}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </section>

          {/* Hybrid PQ-TLS Server Config & Wallet Hygiene */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Hybrid Post-Quantum TLS 1.3 (For RPC &amp; Explorer Servers)
              </h2>
              <div className="relative bg-slate-900 text-slate-100 rounded-md p-4 overflow-x-auto">
                <div className="absolute top-2.5 right-2.5">
                  <CopyButton value={HYBRID_TLS_NGINX_SNIPPET} label="Copy" />
                </div>
                <pre className="text-xs font-mono leading-relaxed pr-16 whitespace-pre">
                  {HYBRID_TLS_NGINX_SNIPPET}
                </pre>
              </div>
            </section>

            <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-3">
              <h2 className="text-base font-semibold text-slate-900">
                Immediate Quantum Hygiene Rules for HMX Holders
              </h2>
              <ul className="text-xs text-slate-600 space-y-2.5 leading-relaxed">
                <li>
                  <strong className="text-slate-900">1. Single-Use Cold Storage Addresses:</strong> Never spend from a cold reserve wallet without sweeping the full remaining balance to a fresh unused address — unspent addresses only expose their Keccak-256 hash, not their public key.
                </li>
                <li>
                  <strong className="text-slate-900">2. Commit-Reveal Vault Protection:</strong> Large treasury and protocol funds can sit behind <span className="font-mono">HimexQuantumShield.sol</span>, requiring a pre-committed Keccak-256 secret before release plus a 7-day timelock for ML-DSA key rotations.
                </li>
                <li>
                  <strong className="text-slate-900">3. Offline Backups Only:</strong> Keep validator mnemonics and ML-DSA-65 secret keys offline on paper or encrypted hardware storage.
                </li>
              </ul>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: GOVERNANCE, EIP-1559 FEES & VPS SERVER SETUP */}
      {activeTab === 'governance' && (
        <GovernanceEip1559Card
          client={client}
          walletAccount={walletAccount}
          activeProvider={activeProvider}
          isReadOnly={isReadOnly}
          isTataNetwork={isTataNetwork}
          isChainOwner={isChainOwner}
          onOpenWalletModal={onOpenWalletModal}
          onSwitchToTataChain={onSwitchToTataChain}
        />
      )}
    </div>
  );
}
