import dns from 'node:dns/promises';
import net from 'node:net';
import { query } from '../db/pool';

export const COMMUNITY_NODE_TYPES = [
  'public_rpc',
  'explorer',
  'full_node',
  'backup_archive',
] as const;

export type CommunityNodeType = (typeof COMMUNITY_NODE_TYPES)[number];

export const COMMUNITY_POOL_CAP_HMX = 3_000_000_000;
export const EMISSION_TOTAL_PERIODS = 100;
export const EMISSION_PERIOD_YEARS = 3;
export const EMISSION_PERIOD_SECONDS = 3 * 365 * 24 * 60 * 60;
export const EMISSION_BLOCKS_PER_PERIOD = 7_884_000;
export const EMISSION_RETENTION_FACTOR = 0.9;
export const EMISSION_GEOM_SUM = (1 - Math.pow(EMISSION_RETENTION_FACTOR, EMISSION_TOTAL_PERIODS)) / (1 - EMISSION_RETENTION_FACTOR);
export const COMMUNITY_ERA0_BUDGET_HMX = COMMUNITY_POOL_CAP_HMX / EMISSION_GEOM_SUM;

const RESERVED_OWNER_HOSTNAMES = new Set([
  'rpchimex.duckdns.org',
  'explorerhimex.duckdns.org',
  'himex.duckdns.org',
  'rpctata.duckdns.org',
  'exploretata.duckdns.org',
  'localhost',
]);

export interface CommunityNodeRecord {
  id: string;
  nodeType: CommunityNodeType;
  label: string;
  endpointUrl: string;
  operatorAddress: string;
  region: string;
  pqPublicKeyHash: string | null;
  syncStatus: 'unknown' | 'synced' | 'syncing' | 'offline' | 'wrong_chain';
  uptimePct: number;
  latencyMs: number | null;
  syncedBlock: number | null;
  servedRequests: number;
  totalChecks: number;
  passedChecks: number;
  performanceScore: number;
  totalRewardedHmx: string;
  lastCheckedAt: string | null;
  createdAt: string;
}

export interface CommunityPoolSummary {
  poolCapHmx: number;
  distributedHmx: number;
  remainingHmx: number;
  currentPeriod: number;
  periodYearsLabel: string;
  periodBudgetHmx: number;
  dailyBudgetHmx: number;
  perBlockRewardHmx: number;
  txRequiredPerBlock: number;
  elapsedDays: number;
  genesisTimestampSec: number;
  activeNodeCount: number;
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;
    if (ip.startsWith('fc') || ip.startsWith('fd') || ip.startsWith('fe80:')) return true;
    if (ip.startsWith('::ffff:')) {
      return isPrivateOrReservedIp(ip.slice(7));
    }
    return false;
  }
  return true;
}

export function validateCommunityEndpointFormat(rawUrl: string): { ok: true; normalized: string; hostname: string } | { ok: false; error: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 300) {
    return { ok: false, error: 'Endpoint URL is required (max 300 chars).' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Enter a valid https:// or http:// endpoint URL.' };
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { ok: false, error: 'Only https:// and http:// endpoints are allowed.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    RESERVED_OWNER_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    return {
      ok: false,
      error: 'Official owner servers and local/internal hosts are excluded from the 3B Community Infrastructure reward pool.',
    };
  }
  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    return {
      ok: false,
      error: 'Private, loopback, or reserved IP addresses cannot register as public community nodes.',
    };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'Endpoint URL must not include embedded credentials.' };
  }
  const clean = parsed.toString().replace(/\/+$/, '');
  return { ok: true, normalized: clean, hostname };
}

export async function assertPublicResolvableHost(hostname: string): Promise<string | null> {
  if (net.isIP(hostname)) {
    if (isPrivateOrReservedIp(hostname)) {
      return 'Target resolves to a private or reserved IP address.';
    }
    return null;
  }
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (records.length === 0) return 'Hostname did not resolve to a public IP.';
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        return 'Hostname resolves to a private or reserved IP address.';
      }
    }
    return null;
  } catch {
    return 'Unable to resolve hostname DNS record.';
  }
}

export function buildCommunityNodeRegisterMessage(params: {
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

export function buildCommunityNodeDeleteMessage(params: {
  chainId: number;
  id: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Community Infrastructure Remove',
    `Chain ID: ${params.chainId}`,
    `Node ID: ${params.id}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

export function buildCommunityDistributeMessage(params: {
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

export function computePerformanceScore(params: {
  uptimePct: number;
  syncStatus: string;
  latencyMs: number | null;
  servedRequests: number;
}): number {
  const uptimeScore = Math.max(0, Math.min(100, params.uptimePct)) * 0.35;
  const syncScore =
    params.syncStatus === 'synced'
      ? 25
      : params.syncStatus === 'syncing'
        ? 10
        : 0;
  let latencyScore = 0;
  if (params.syncStatus === 'synced' || params.syncStatus === 'syncing') {
    const ms = params.latencyMs ?? 5000;
    latencyScore = ms <= 150 ? 20 : ms <= 400 ? 16 : ms <= 1000 ? 11 : ms <= 2500 ? 6 : 2;
  }
  const serviceScore = Math.min(20, Math.log10(Math.max(1, params.servedRequests + 1)) * 5);
  return Math.round((uptimeScore + syncScore + latencyScore + serviceScore) * 100) / 100;
}

let infraTablesEnsured = false;

export async function ensureCommunityInfraTables(): Promise<void> {
  if (infraTablesEnsured) return;
  await query(`
    CREATE TABLE IF NOT EXISTS community_nodes (
      id BIGSERIAL PRIMARY KEY,
      node_type VARCHAR(32) NOT NULL,
      label VARCHAR(80) NOT NULL,
      endpoint_url TEXT NOT NULL UNIQUE,
      operator_address VARCHAR(42) NOT NULL,
      region VARCHAR(64) NOT NULL DEFAULT 'Global',
      pq_pubkey_hash VARCHAR(66),
      sync_status VARCHAR(24) NOT NULL DEFAULT 'unknown',
      uptime_pct NUMERIC(5, 2) NOT NULL DEFAULT 0,
      latency_ms INTEGER,
      synced_block BIGINT,
      served_requests BIGINT NOT NULL DEFAULT 0,
      total_checks INTEGER NOT NULL DEFAULT 0,
      passed_checks INTEGER NOT NULL DEFAULT 0,
      performance_score NUMERIC(6, 2) NOT NULL DEFAULT 0,
      total_rewarded_hmx NUMERIC(30, 8) NOT NULL DEFAULT 0,
      last_checked_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await query(`
    CREATE TABLE IF NOT EXISTS community_infra_pool_state (
      id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
      pool_cap_hmx NUMERIC(30, 8) NOT NULL DEFAULT 3000000000,
      distributed_hmx NUMERIC(30, 8) NOT NULL DEFAULT 0,
      genesis_timestamp_sec BIGINT NOT NULL DEFAULT 1798110001,
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await query(`
    INSERT INTO community_infra_pool_state (id, pool_cap_hmx, distributed_hmx, genesis_timestamp_sec)
    VALUES (1, 3000000000, 0, 1798110001)
    ON CONFLICT (id) DO NOTHING;
  `);
  infraTablesEnsured = true;
}

export async function listCommunityNodesAndPool(): Promise<{
  nodes: CommunityNodeRecord[];
  pool: CommunityPoolSummary;
}> {
  await ensureCommunityInfraTables();
  const [nodesRes, stateRes, blockZeroRes] = await Promise.all([
    query<{
      id: string;
      node_type: string;
      label: string;
      endpoint_url: string;
      operator_address: string;
      region: string;
      pq_pubkey_hash: string | null;
      sync_status: string;
      uptime_pct: string;
      latency_ms: number | null;
      synced_block: string | null;
      served_requests: string;
      total_checks: number;
      passed_checks: number;
      performance_score: string;
      total_rewarded_hmx: string;
      last_checked_at: string | null;
      created_at: string;
    }>(
      `SELECT id::text, node_type, label, endpoint_url, operator_address, region, pq_pubkey_hash,
              sync_status, uptime_pct::text, latency_ms, synced_block::text,
              served_requests::text, total_checks, passed_checks, performance_score::text,
              total_rewarded_hmx::text, last_checked_at::text, created_at::text
       FROM community_nodes
       ORDER BY performance_score DESC, created_at ASC`
    ),
    query<{
      pool_cap_hmx: string;
      distributed_hmx: string;
      genesis_timestamp_sec: string;
    }>('SELECT pool_cap_hmx::text, distributed_hmx::text, genesis_timestamp_sec::text FROM community_infra_pool_state WHERE id = 1'),
    query<{ timestamp: string }>('SELECT timestamp::text FROM blocks WHERE number = 0 LIMIT 1').catch(() => ({ rows: [] })),
  ]);

  const state = stateRes.rows[0];
  const poolCapHmx = Number(state?.pool_cap_hmx ?? COMMUNITY_POOL_CAP_HMX);
  const distributedHmx = Number(state?.distributed_hmx ?? 0);
  const genesisTimestampSec = Number(blockZeroRes.rows[0]?.timestamp ?? state?.genesis_timestamp_sec ?? 1798110001);
  const nowSec = Math.floor(Date.now() / 1000);
  const elapsedSec = Math.max(0, nowSec - genesisTimestampSec);
  const elapsedDays = Math.floor(elapsedSec / 86_400);
  const currentPeriod = Math.min(EMISSION_TOTAL_PERIODS - 1, Math.floor(elapsedSec / EMISSION_PERIOD_SECONDS));

  const periodBudgetHmx = COMMUNITY_ERA0_BUDGET_HMX * Math.pow(EMISSION_RETENTION_FACTOR, currentPeriod);
  const dailyBudgetHmx = periodBudgetHmx / (EMISSION_PERIOD_YEARS * 365);
  const perBlockRewardHmx = periodBudgetHmx / EMISSION_BLOCKS_PER_PERIOD;
  const remainingHmx = Math.max(0, poolCapHmx - distributedHmx);
  const txRequiredPerBlock = 1 + Math.floor(elapsedDays / 10);

  const nodes: CommunityNodeRecord[] = nodesRes.rows.map((r) => ({
    id: r.id,
    nodeType: (COMMUNITY_NODE_TYPES.includes(r.node_type as CommunityNodeType)
      ? r.node_type
      : 'public_rpc') as CommunityNodeType,
    label: r.label,
    endpointUrl: r.endpoint_url,
    operatorAddress: r.operator_address,
    region: r.region,
    pqPublicKeyHash: r.pq_pubkey_hash,
    syncStatus: (['unknown', 'synced', 'syncing', 'offline', 'wrong_chain'].includes(r.sync_status)
      ? r.sync_status
      : 'unknown') as CommunityNodeRecord['syncStatus'],
    uptimePct: Number(r.uptime_pct ?? 0),
    latencyMs: r.latency_ms,
    syncedBlock: r.synced_block !== null ? Number(r.synced_block) : null,
    servedRequests: Number(r.served_requests ?? 0),
    totalChecks: Number(r.total_checks ?? 0),
    passedChecks: Number(r.passed_checks ?? 0),
    performanceScore: Number(r.performance_score ?? 0),
    totalRewardedHmx: r.total_rewarded_hmx,
    lastCheckedAt: r.last_checked_at,
    createdAt: r.created_at,
  }));

  return {
    nodes,
    pool: {
      poolCapHmx,
      distributedHmx,
      remainingHmx,
      currentPeriod,
      periodYearsLabel: `Y${currentPeriod * 3 + 1}–${(currentPeriod + 1) * 3}`,
      periodBudgetHmx,
      dailyBudgetHmx,
      perBlockRewardHmx,
      txRequiredPerBlock,
      elapsedDays,
      genesisTimestampSec,
      activeNodeCount: nodes.filter((n) => n.syncStatus === 'synced').length,
    },
  };
}

export async function probeExternalCommunityNode(params: {
  endpointUrl: string;
  nodeType: CommunityNodeType;
  expectedChainId: number;
  referenceBlock: number;
  referenceAddress?: string;
}): Promise<{
  ok: boolean;
  syncStatus: CommunityNodeRecord['syncStatus'];
  latencyMs: number;
  syncedBlock: number | null;
  archiveVerified?: boolean;
  detail: string;
}> {
  const formatCheck = validateCommunityEndpointFormat(params.endpointUrl);
  if (!formatCheck.ok) {
    return { ok: false, syncStatus: 'offline', latencyMs: 0, syncedBlock: null, detail: formatCheck.error };
  }
  const dnsErr = await assertPublicResolvableHost(formatCheck.hostname);
  if (dnsErr) {
    return { ok: false, syncStatus: 'offline', latencyMs: 0, syncedBlock: null, detail: dnsErr };
  }

  const started = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    if (params.nodeType === 'explorer') {
      const target = `${formatCheck.normalized}/api/v1/stats`;
      const res = await fetch(target, { signal: controller.signal, redirect: 'error' });
      const latencyMs = Date.now() - started;
      if (!res.ok) {
        return { ok: false, syncStatus: 'offline', latencyMs, syncedBlock: null, detail: `Explorer HTTP ${res.status}` };
      }
      const data = (await res.json()) as { chainId?: number; latestBlock?: number };
      if (Number(data.chainId) !== params.expectedChainId) {
        return { ok: false, syncStatus: 'wrong_chain', latencyMs, syncedBlock: null, detail: `Unexpected chainId ${String(data.chainId)}` };
      }
      const blockNum = typeof data.latestBlock === 'number' ? data.latestBlock : null;
      const synced = blockNum !== null && (params.referenceBlock <= 5 || blockNum >= params.referenceBlock - 10);
      return {
        ok: true,
        syncStatus: synced ? 'synced' : 'syncing',
        latencyMs,
        syncedBlock: blockNum,
        detail: synced ? 'Explorer live & synced' : 'Explorer reachable, syncing blocks',
      };
    }

    const rpcCalls: Array<{ jsonrpc: string; id: number; method: string; params: unknown[] }> = [
      { jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] },
      { jsonrpc: '2.0', id: 2, method: 'eth_blockNumber', params: [] },
      { jsonrpc: '2.0', id: 3, method: 'eth_syncing', params: [] },
    ];
    if (params.nodeType === 'backup_archive' && params.referenceAddress && /^0x[0-9a-fA-F]{40}$/.test(params.referenceAddress)) {
      rpcCalls.push({ jsonrpc: '2.0', id: 4, method: 'eth_getBalance', params: [params.referenceAddress, '0x0'] });
    }

    const res = await fetch(formatCheck.normalized, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      redirect: 'error',
      body: JSON.stringify(rpcCalls),
    });
    const latencyMs = Date.now() - started;
    if (!res.ok) {
      return { ok: false, syncStatus: 'offline', latencyMs, syncedBlock: null, detail: `RPC HTTP ${res.status}` };
    }
    const payload = (await res.json()) as Array<{ id: number; result?: unknown; error?: unknown }>;
    if (!Array.isArray(payload)) {
      return { ok: false, syncStatus: 'offline', latencyMs, syncedBlock: null, detail: 'Invalid JSON-RPC batch response' };
    }
    const chainIdHex = payload.find((r) => r.id === 1)?.result;
    const blockHex = payload.find((r) => r.id === 2)?.result;
    const syncing = payload.find((r) => r.id === 3)?.result;
    const archiveEntry = payload.find((r) => r.id === 4);
    const parsedChainId = typeof chainIdHex === 'string' ? Number(BigInt(chainIdHex)) : NaN;
    if (parsedChainId !== params.expectedChainId) {
      return { ok: false, syncStatus: 'wrong_chain', latencyMs, syncedBlock: null, detail: `Chain ID mismatch (${String(parsedChainId)})` };
    }
    const blockNum = typeof blockHex === 'string' ? Number(BigInt(blockHex)) : null;
    const isSyncing = syncing !== false && syncing !== undefined && syncing !== null;
    const nearHead = blockNum !== null && (params.referenceBlock <= 5 || blockNum >= params.referenceBlock - 10);
    const synced = !isSyncing && nearHead;
    const archiveVerified =
      params.nodeType === 'backup_archive'
        ? Boolean(archiveEntry && typeof archiveEntry.result === 'string' && !archiveEntry.error)
        : undefined;
    const detail =
      params.nodeType === 'backup_archive'
        ? synced
          ? archiveVerified
            ? 'Archive node online, synced & block #0 state verified'
            : 'Node synced, but archive block #0 state lookup failed'
          : 'Archive node online, catching up'
        : synced
          ? 'RPC node online & synced'
          : 'RPC node online, catching up';
    return {
      ok: true,
      syncStatus: synced ? 'synced' : 'syncing',
      latencyMs,
      syncedBlock: blockNum,
      archiveVerified,
      detail,
    };
  } catch (err) {
    const latencyMs = Date.now() - started;
    return {
      ok: false,
      syncStatus: 'offline',
      latencyMs,
      syncedBlock: null,
      detail: err instanceof Error ? err.message : 'Node unreachable',
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function getCommunityBootstrapInfo(params: {
  chainId: number;
  gethRpcUrl: string;
  beaconApiUrl: string;
}): Promise<{
  chainId: number;
  networkId: number;
  chainIdHex: string;
  gethEnode: string | null;
  beaconEnr: string | null;
  p2pPorts: { geth: string; lighthouseBeacon: string };
  officialRpc: string;
  officialExplorer: string;
  composeFile: string;
  setupScript: string;
  genesisTimestampSec: number;
  latestBlock: number;
}> {
  let gethEnode: string | null = null;
  let beaconEnr: string | null = null;
  let latestBlock = 0;
  let genesisTimestampSec = 1798110001;

  try {
    const cpRes = await query<{ latest_indexed_block: string }>('SELECT latest_indexed_block::text FROM chain_checkpoints WHERE id = 1').catch(() => ({ rows: [] }));
    latestBlock = Math.max(0, Number(cpRes.rows[0]?.latest_indexed_block ?? 0));
    const b0 = await query<{ timestamp: string }>('SELECT timestamp::text FROM blocks WHERE number = 0 LIMIT 1').catch(() => ({ rows: [] }));
    if (b0.rows[0]?.timestamp) genesisTimestampSec = Number(b0.rows[0].timestamp);
  } catch {
    // Keep defaults if DB is still initializing
  }

  // Try Lighthouse node identity (standard public API, read-only)
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(`${params.beaconApiUrl.replace(/\/+$/, '')}/eth/v1/node/identity`, { signal: ctrl.signal });
      if (res.ok) {
        const body = (await res.json()) as { data?: { enr?: string } };
        if (body?.data?.enr && typeof body.data.enr === 'string' && body.data.enr.startsWith('enr:')) {
          beaconEnr = body.data.enr;
        }
      }
    } finally {
      clearTimeout(t);
    }
  } catch {
    // Optional; ignore if beacon API unreachable
  }

  // Try Geth admin_nodeInfo only on internal Geth HTTP endpoint (never exposed publicly)
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 2500);
    try {
      const res = await fetch(params.gethRpcUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: ctrl.signal,
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'admin_nodeInfo', params: [] }),
      });
      if (res.ok) {
        const body = (await res.json()) as { result?: { enode?: string } };
        const rawEnode = body?.result?.enode;
        if (typeof rawEnode === 'string' && rawEnode.startsWith('enode://') && !rawEnode.includes('@127.0.0.1:')) {
          gethEnode = rawEnode;
        }
      }
    } finally {
      clearTimeout(t);
    }
  } catch {
    // Optional; admin API is typically disabled by default for security
  }

  return {
    chainId: params.chainId,
    networkId: params.chainId,
    chainIdHex: `0x${params.chainId.toString(16)}`,
    gethEnode,
    beaconEnr,
    p2pPorts: {
      geth: '30303 (TCP/UDP)',
      lighthouseBeacon: '9000 (TCP/UDP)',
    },
    officialRpc: 'https://rpchimex.duckdns.org/rpc',
    officialExplorer: 'https://explorerhimex.duckdns.org',
    composeFile: 'docker-compose.community.yml',
    setupScript: 'deploy/community/setup-community-node.sh',
    genesisTimestampSec,
    latestBlock,
  };
}

let monitorTimer: NodeJS.Timeout | null = null;
let monitorRunning = false;

export async function probeAllCommunityNodes(params: {
  expectedChainId: number;
  referenceAddress?: string;
}): Promise<number> {
  if (monitorRunning) return 0;
  monitorRunning = true;
  try {
    await ensureCommunityInfraTables();
    const listRes = await query<{
      id: string;
      node_type: string;
      endpoint_url: string;
      total_checks: number;
      passed_checks: number;
      served_requests: string;
    }>('SELECT id::text, node_type, endpoint_url, total_checks, passed_checks, served_requests::text FROM community_nodes ORDER BY id ASC LIMIT 200');
    if (listRes.rows.length === 0) return 0;

    const cpRes = await query<{ latest_indexed_block: string }>('SELECT latest_indexed_block::text FROM chain_checkpoints WHERE id = 1').catch(() => ({ rows: [] }));
    const refBlock = Number(cpRes.rows[0]?.latest_indexed_block ?? 0);

    let probedCount = 0;
    for (const row of listRes.rows) {
      const probe = await probeExternalCommunityNode({
        endpointUrl: row.endpoint_url,
        nodeType: row.node_type as CommunityNodeType,
        expectedChainId: params.expectedChainId,
        referenceBlock: refBlock,
        referenceAddress: params.referenceAddress,
      });
      const totalChecks = Number(row.total_checks) + 1;
      const passedChecks = Number(row.passed_checks) + (probe.ok ? 1 : 0);
      const servedRequests = Number(row.served_requests) + (probe.ok ? 1 : 0);
      const uptimePct = Math.round((passedChecks / totalChecks) * 10000) / 100;
      const performanceScore = computePerformanceScore({
        uptimePct,
        syncStatus: probe.syncStatus,
        latencyMs: probe.latencyMs,
        servedRequests,
      });
      await query(
        `UPDATE community_nodes
         SET sync_status = $1, uptime_pct = $2, latency_ms = $3, synced_block = $4,
             served_requests = $5, total_checks = $6, passed_checks = $7,
             performance_score = $8, last_checked_at = NOW()
         WHERE id = $9::bigint`,
        [probe.syncStatus, uptimePct, probe.latencyMs, probe.syncedBlock, servedRequests, totalChecks, passedChecks, performanceScore, row.id]
      );
      probedCount += 1;
    }
    return probedCount;
  } catch (err) {
    console.error('[community-monitor] Periodic probe error:', err);
    return 0;
  } finally {
    monitorRunning = false;
  }
}

export function startCommunityNodeMonitor(params: {
  expectedChainId: number;
  intervalMs: number;
  referenceAddress?: string;
}): void {
  stopCommunityNodeMonitor();
  monitorTimer = setInterval(() => {
    void probeAllCommunityNodes({
      expectedChainId: params.expectedChainId,
      referenceAddress: params.referenceAddress,
    });
  }, params.intervalMs);
  console.log(`[community-monitor] Auto health monitor enabled (every ${Math.round(params.intervalMs / 1000)}s).`);
}

export function stopCommunityNodeMonitor(): void {
  if (monitorTimer) {
    clearInterval(monitorTimer);
    monitorTimer = null;
  }
}
