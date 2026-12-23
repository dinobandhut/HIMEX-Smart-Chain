import { env } from '../config/env';

interface JsonRpcResponse<T = unknown> {
  jsonrpc: string;
  id: number | string | null;
  result?: T;
  error?: { code: number; message: string; data?: unknown };
}

const NODE_COOLDOWN_MS = 15_000;
const rpcCooldownUntil = new Map<string, number>();
const beaconCooldownUntil = new Map<string, number>();

function uniqueUrls(primary: string, fallbacks: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of [primary, ...fallbacks]) {
    const normalized = raw.trim().replace(/\/+$/, '');
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    out.push(normalized);
  }
  return out;
}

function orderedCandidates(urls: string[], cooldowns: Map<string, number>): string[] {
  const now = Date.now();
  const healthy = urls.filter((u) => (cooldowns.get(u) ?? 0) <= now);
  const cooling = urls.filter((u) => (cooldowns.get(u) ?? 0) > now);
  return [...healthy, ...cooling];
}

export function getConfiguredRpcUrls(): string[] {
  return uniqueUrls(env.GETH_HTTP_RPC_URL, env.GETH_FALLBACK_RPC_URLS);
}

export function getConfiguredBeaconUrls(): string[] {
  return uniqueUrls(env.LIGHTHOUSE_BEACON_API_URL, env.LIGHTHOUSE_FALLBACK_BEACON_URLS);
}

export function getUpstreamHealthSummary() {
  const now = Date.now();
  const rpcUrls = getConfiguredRpcUrls();
  const beaconUrls = getConfiguredBeaconUrls();
  return {
    rpcNodesTotal: rpcUrls.length,
    rpcNodesHealthy: rpcUrls.filter((u) => (rpcCooldownUntil.get(u) ?? 0) <= now).length,
    beaconNodesTotal: beaconUrls.length,
    beaconNodesHealthy: beaconUrls.filter((u) => (beaconCooldownUntil.get(u) ?? 0) <= now).length,
  };
}

export async function gethRpcCall<T = unknown>(
  method: string,
  params: unknown[] = [],
  id: number | string | null = 1
): Promise<T> {
  const candidates = orderedCandidates(getConfiguredRpcUrls(), rpcCooldownUntil);
  let lastError: unknown = new Error('No Geth RPC endpoint available');

  for (const url of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id, method, params }),
        signal: controller.signal,
      });

      if (!res.ok) {
        rpcCooldownUntil.set(url, Date.now() + NODE_COOLDOWN_MS);
        lastError = new Error(`Geth HTTP ${res.status}: ${res.statusText}`);
        continue;
      }

      const payload = (await res.json()) as JsonRpcResponse<T>;
      rpcCooldownUntil.delete(url);
      if (payload.error) {
        throw new Error(`Geth RPC error (${payload.error.code}): ${payload.error.message}`);
      }
      return payload.result as T;
    } catch (err) {
      if (err instanceof Error && err.message.startsWith('Geth RPC error (')) {
        throw err;
      }
      rpcCooldownUntil.set(url, Date.now() + NODE_COOLDOWN_MS);
      lastError = err;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All execution RPC nodes unavailable');
}

export async function gethRawForward(body: unknown): Promise<{ status: number; data: unknown }> {
  const candidates = orderedCandidates(getConfiguredRpcUrls(), rpcCooldownUntil);
  let lastError: unknown = new Error('No Geth RPC endpoint available');

  for (const url of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: controller.signal,
      });

      if (res.status >= 502 && res.status <= 504 && candidates.length > 1) {
        rpcCooldownUntil.set(url, Date.now() + NODE_COOLDOWN_MS);
        lastError = new Error(`Upstream Geth HTTP ${res.status}`);
        continue;
      }

      const data = await res.json();
      rpcCooldownUntil.delete(url);
      return { status: res.status, data };
    } catch (err) {
      rpcCooldownUntil.set(url, Date.now() + NODE_COOLDOWN_MS);
      lastError = err;
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError instanceof Error ? lastError : new Error('All execution RPC nodes unavailable');
}

export interface BeaconFinalityCheckpoints {
  data: {
    previous_justified: { epoch: string; root: string };
    current_justified: { epoch: string; root: string };
    finalized: { epoch: string; root: string };
  };
}

export interface BeaconValidatorEntry {
  index: string;
  balance: string;
  status: string;
  validator: {
    pubkey: string;
    withdrawal_credentials: string;
    effective_balance: string;
    slashed: boolean;
    activation_epoch: string;
    exit_epoch: string;
  };
}

export async function lighthouseGet<T>(path: string): Promise<T | null> {
  const candidates = orderedCandidates(getConfiguredBeaconUrls(), beaconCooldownUntil);

  for (const baseUrl of candidates) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8_000);
    try {
      const res = await fetch(`${baseUrl}${path}`, {
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) {
        beaconCooldownUntil.set(baseUrl, Date.now() + NODE_COOLDOWN_MS);
        continue;
      }
      beaconCooldownUntil.delete(baseUrl);
      return (await res.json()) as T;
    } catch {
      beaconCooldownUntil.set(baseUrl, Date.now() + NODE_COOLDOWN_MS);
    } finally {
      clearTimeout(timeout);
    }
  }

  return null;
}
