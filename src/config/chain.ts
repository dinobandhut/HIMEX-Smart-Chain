export const TATA_CHAIN_CONFIG = {
  chainIdDecimal: 810161,
  chainIdHex: '0xc5cb1',
  chainName: 'HIMEX Smart Chain',
  explorerName: 'HIMEX Explorer',
  rpcUrl: 'https://rpchimex.duckdns.org/rpc',
  explorerUrl: 'https://explorerhimex.duckdns.org',
  infoUrl: 'https://himex.duckdns.org',
  logoUrl: 'https://gateway.pinata.cloud/ipfs/bafkreibo2rh25mov53dumr4ddpwdseal3sov3gq7f6t7zdojmxv266nhgy',
  logoIpfsUri: 'ipfs://bafkreibo2rh25mov53dumr4ddpwdseal3sov3gq7f6t7zdojmxv266nhgy',
  nativeCurrency: {
    name: 'HIMEX',
    symbol: 'HMX',
    decimals: 18,
  },
  totalSupplyTata: '10,000,000,000',
  totalSupply: '10,000,000,000',
  ownerAddress: (import.meta.env.VITE_TATA_OWNER_ADDRESS as string | undefined)?.trim() || '0x3f48248ffe235a5205d1d781fb6c852c71fc1556',
  defaultRpcPath: '/rpc',
  defaultApiPath: '/api/v1',
};

export const HIMEX_CHAIN_CONFIG = TATA_CHAIN_CONFIG;

export type SiteMode = 'explorer' | 'portal' | 'all';

export function getSiteMode(): SiteMode {
  if (typeof window === 'undefined') return 'all';

  const params = new URLSearchParams(window.location.search);
  const modeParam = params.get('mode')?.trim().toLowerCase();
  if (modeParam === 'explorer') return 'explorer';
  if (modeParam === 'portal' || modeParam === 'app' || modeParam === 'info') return 'portal';
  if (modeParam === 'all') return 'all';

  const host = window.location.hostname.toLowerCase();
  if (host === 'explorerhimex.duckdns.org') return 'explorer';
  if (host === 'himex.duckdns.org') return 'portal';
  return 'all';
}

export function buildExplorerUrl(query?: Record<string, string>): string {
  const base = TATA_CHAIN_CONFIG.explorerUrl.replace(/\/+$/, '');
  if (!query || Object.keys(query).length === 0) return base;
  const params = new URLSearchParams(query);
  return `${base}/?${params.toString()}`;
}

export function buildPortalUrl(query?: Record<string, string>): string {
  const base = TATA_CHAIN_CONFIG.infoUrl.replace(/\/+$/, '');
  if (!query || Object.keys(query).length === 0) return base;
  const params = new URLSearchParams(query);
  return `${base}/?${params.toString()}`;
}

const STORAGE_RPC_KEY = 'tataservice_rpc_url';
const STORAGE_API_KEY = 'tataservice_api_url';
const STORAGE_WC_PROJECT_ID_KEY = 'tataservice_wc_project_id';
export const DEFAULT_WALLETCONNECT_PROJECT_ID = 'a9727142d5c63bf2da69f13f1401ecba';

export function getSavedEndpoints(): { rpcUrl: string; apiUrl: string } {
  const defaultOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const envRpc = (import.meta.env.VITE_TATA_RPC_URL as string | undefined)?.trim();
  const envApi = (import.meta.env.VITE_TATA_API_URL as string | undefined)?.trim();

  if (typeof window === 'undefined') {
    return {
      rpcUrl: envRpc || TATA_CHAIN_CONFIG.rpcUrl,
      apiUrl: envApi || `${TATA_CHAIN_CONFIG.explorerUrl}/api/v1`,
    };
  }

  let savedRpc = window.localStorage.getItem(STORAGE_RPC_KEY)?.trim();
  if (savedRpc && (savedRpc.includes('rpctata.duckdns.org') || savedRpc.includes('exploretata.duckdns.org'))) {
    savedRpc = savedRpc
      .replace(/rpctata\.duckdns\.org/gi, 'rpchimex.duckdns.org')
      .replace(/exploretata\.duckdns\.org/gi, 'rpchimex.duckdns.org');
    window.localStorage.setItem(STORAGE_RPC_KEY, savedRpc);
  }
  let savedApi = window.localStorage.getItem(STORAGE_API_KEY)?.trim();
  if (savedApi && savedApi.includes('exploretata.duckdns.org')) {
    savedApi = savedApi.replace(/exploretata\.duckdns\.org/gi, 'explorerhimex.duckdns.org');
    window.localStorage.setItem(STORAGE_API_KEY, savedApi);
  }

  const host = window.location.hostname.toLowerCase();
  const isPreviewHost = host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1';

  return {
    rpcUrl: savedRpc || envRpc || (isPreviewHost ? TATA_CHAIN_CONFIG.rpcUrl : `${defaultOrigin}${TATA_CHAIN_CONFIG.defaultRpcPath}`),
    apiUrl: savedApi || envApi || (isPreviewHost ? `${TATA_CHAIN_CONFIG.explorerUrl}/api/v1` : `${defaultOrigin}${TATA_CHAIN_CONFIG.defaultApiPath}`),
  };
}

export function saveEndpoints(rpcUrl: string, apiUrl: string): void {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(STORAGE_RPC_KEY, rpcUrl.trim());
  window.localStorage.setItem(STORAGE_API_KEY, apiUrl.trim());
}

const STORAGE_BACKUP_RPCS_KEY = 'himex_backup_rpc_urls';

function parseValidHttpRpcUrls(raw: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const part of raw.split(/[,\n]+/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    try {
      const u = new URL(trimmed);
      if (u.protocol === 'https:' || u.protocol === 'http:') {
        const clean = u.toString().replace(/\/+$/, '');
        if (!seen.has(clean)) {
          seen.add(clean);
          out.push(clean);
        }
      }
    } catch {
      // ignore invalid URLs
    }
  }
  return out;
}

export function getSavedBackupRpcUrls(): string[] {
  const envBackups = (import.meta.env.VITE_HIMEX_BACKUP_RPC_URLS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return parseValidHttpRpcUrls(envBackups);
  const stored = window.localStorage.getItem(STORAGE_BACKUP_RPCS_KEY)?.trim() || '';
  return parseValidHttpRpcUrls(`${stored}\n${envBackups}`);
}

export function saveBackupRpcUrls(urls: string[]): void {
  if (typeof window === 'undefined') return;
  const clean = parseValidHttpRpcUrls(urls.join('\n'));
  if (clean.length > 0) {
    window.localStorage.setItem(STORAGE_BACKUP_RPCS_KEY, clean.join('\n'));
  } else {
    window.localStorage.removeItem(STORAGE_BACKUP_RPCS_KEY);
  }
}

const STORAGE_MINER_ADDRESS_KEY = 'tataservice_pow_miner_address';

export function getSavedWalletConnectProjectId(): string {
  const envId = (import.meta.env.VITE_WALLETCONNECT_PROJECT_ID as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envId || DEFAULT_WALLETCONNECT_PROJECT_ID;
  return (
    window.localStorage.getItem(STORAGE_WC_PROJECT_ID_KEY)?.trim() ||
    envId ||
    DEFAULT_WALLETCONNECT_PROJECT_ID
  );
}

export function saveWalletConnectProjectId(projectId: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = projectId.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_WC_PROJECT_ID_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_WC_PROJECT_ID_KEY);
  }
}

export const DEFAULT_MINER_ADDRESS = '0xb4b1191fbbd4184d86053a171848ca401e892c60';

export function getSavedMinerAddress(): string {
  const envAddr = (import.meta.env.VITE_TATA_MINER_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_MINER_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('miner')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_MINER_ADDRESS_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_MINER_ADDRESS_KEY)?.trim() || envAddr || DEFAULT_MINER_ADDRESS;
}

export function saveMinerAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_MINER_ADDRESS_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_MINER_ADDRESS_KEY);
  }
}

export const DEFAULT_VALIDATOR_MANAGER_ADDRESS = '0x3b15FB9CD0Debef21c76008143322324D8dFa91B';
const STORAGE_VALIDATOR_MANAGER_KEY = 'tataservice_validator_manager_address';

export function getSavedValidatorManagerAddress(): string {
  const envAddr = (import.meta.env.VITE_TATA_VALIDATOR_MANAGER_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_VALIDATOR_MANAGER_ADDRESS;
  return window.localStorage.getItem(STORAGE_VALIDATOR_MANAGER_KEY)?.trim() || envAddr || DEFAULT_VALIDATOR_MANAGER_ADDRESS;
}

export function saveValidatorManagerAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_VALIDATOR_MANAGER_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_VALIDATOR_MANAGER_KEY);
  }
}

export const DEFAULT_DELEGATION_ADDRESS = '0xc5b708fAF468eCFB7De380F4ae5DB112065FfB7a';
const STORAGE_DELEGATION_CONTRACT_KEY = 'tataservice_delegation_contract_address';

export function getSavedDelegationAddress(): string {
  const envAddr = (import.meta.env.VITE_TATA_DELEGATION_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_DELEGATION_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('delegation')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_DELEGATION_CONTRACT_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_DELEGATION_CONTRACT_KEY)?.trim() || envAddr || DEFAULT_DELEGATION_ADDRESS;
}

export function saveDelegationAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_DELEGATION_CONTRACT_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_DELEGATION_CONTRACT_KEY);
  }
}

export const PUBLIC_VALIDATOR_REQUIRED_USDT = 5500;
const STORAGE_PUBLIC_VALIDATOR_KEY = 'himex_public_validator_registry_address';

export function getSavedPublicValidatorAddress(): string {
  const envAddr = (import.meta.env.VITE_HIMEX_PUBLIC_VALIDATOR_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('publicValidator')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_PUBLIC_VALIDATOR_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_PUBLIC_VALIDATOR_KEY)?.trim() || envAddr;
}

export function savePublicValidatorAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_PUBLIC_VALIDATOR_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_PUBLIC_VALIDATOR_KEY);
  }
}

export const EMISSION_300Y_CONFIG = {
  years: 300,
  halvingYears: 3,
  totalEras: 100,
  decayPercentPerPeriod: 10,
  retentionFactor: 0.9,
  geometricSum: '9.999734386011124125',
  blockTimeSeconds: 12,
  blocksPerYear: 2_628_000,
  halvingIntervalBlocks: 7_884_000,
  totalBlocks300Y: 788_400_000,
  poolCapHmx: 4_000_000_000,
  totalLockedCapHmx: 8_000_000_000,
  treasuryReserveHmx: 2_000_000_000,
  era0BudgetHmx: '400010624.841765695246904246',
  era0BlockRewardHmx: '50.737014820112340848',
  era0BlockRewardWei: '50737014820112340848',
  era99BudgetHmx: '11805.379739661385449158',
  era99YearHmx: '3935.126579887128483053',
  era99DayHmx: '10.781168712019530091',
  era99BlockRewardHmx: '0.001497384543336045',
  txReqBase: 1,
  txReqStepDays: 10,
  txReqYear300: 10_951,
} as const;

export const DEFAULT_EMISSION_VAULT_300Y_ADDRESS = '0x0000000000000000000000000000000000008101';
export const EMISSION_VAULT_300Y_POOL_CAP_HMX = EMISSION_300Y_CONFIG.poolCapHmx;
export const EMISSION_VAULT_300Y_YEARS = EMISSION_300Y_CONFIG.years;
const STORAGE_EMISSION_VAULT_300Y_KEY = 'himex_emission_vault_300y_address';

export function getSavedEmissionVault300YAddress(): string {
  const envAddr = (import.meta.env.VITE_HIMEX_EMISSION_VAULT_300Y_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_EMISSION_VAULT_300Y_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('vault300y')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_EMISSION_VAULT_300Y_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_EMISSION_VAULT_300Y_KEY)?.trim() || envAddr || DEFAULT_EMISSION_VAULT_300Y_ADDRESS;
}

export function saveEmissionVault300YAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_EMISSION_VAULT_300Y_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_EMISSION_VAULT_300Y_KEY);
  }
}
