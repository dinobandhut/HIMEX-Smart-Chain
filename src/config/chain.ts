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

export const DEFAULT_MINER_ADDRESS = '0x27Dd813390dAB67723298F267105c8e78eABe7ed';

const STALE_MINER_ADDRESSES = new Set([
  '0xb4b1191fbbd4184d86053a171848ca401e892c60', // now HimexPublicValidatorRegistry on live chain
]);

const STALE_DELEGATION_ADDRESSES = new Set([
  '0xc5b708faf468ecfb7de380f4ae5db112065ffb7a', // previous chain deployment (no code on current genesis)
]);

export function getSavedMinerAddress(): string {
  const envAddr = (import.meta.env.VITE_TATA_MINER_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_MINER_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('miner')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_MINER_ADDRESS_KEY, queryAddr);
    return queryAddr;
  }
  const saved = window.localStorage.getItem(STORAGE_MINER_ADDRESS_KEY)?.trim() || '';
  if (saved && STALE_MINER_ADDRESSES.has(saved.toLowerCase())) {
    window.localStorage.removeItem(STORAGE_MINER_ADDRESS_KEY);
    return envAddr || DEFAULT_MINER_ADDRESS;
  }
  return saved || envAddr || DEFAULT_MINER_ADDRESS;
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

export const DEFAULT_VALIDATOR_MANAGER_ADDRESS = '0x4db6c8d78328af3a391131b54428d36d7138de7b';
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

export const DEFAULT_DELEGATION_ADDRESS = '0xD12d504A354B19EF4ED51F1af7B3D4cba9B13438';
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
  const saved = window.localStorage.getItem(STORAGE_DELEGATION_CONTRACT_KEY)?.trim() || '';
  if (saved && STALE_DELEGATION_ADDRESSES.has(saved.toLowerCase())) {
    window.localStorage.removeItem(STORAGE_DELEGATION_CONTRACT_KEY);
    return envAddr || DEFAULT_DELEGATION_ADDRESS;
  }
  return saved || envAddr || DEFAULT_DELEGATION_ADDRESS;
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

export const DEFAULT_DEPOSIT_CONTRACT_ADDRESS = '0x9b70c419c325Bb9291046bbC0A077B31dE9924c8';
export const DEFAULT_QUANTUM_SHIELD_ADDRESS = '0x8861844904062e3c25db9a0bdaedd91c039bf7c8';
export const DEFAULT_WHMX_ADDRESS = '0x3f6208bf4649cd73fec075c6e8d2de0085f93a5e';
export const DEFAULT_PUBLIC_VALIDATOR_ADDRESS = '0xB4b1191FBbD4184D86053a171848CA401e892C60';
export const PUBLIC_VALIDATOR_REQUIRED_USDT = 5500;
const STORAGE_PUBLIC_VALIDATOR_KEY = 'himex_public_validator_registry_address';

const STALE_PUBLIC_VALIDATOR_PREFIX = '0x511351';
const STALE_PUBLIC_VALIDATOR_SUFFIX = '193bce';

export function getSavedPublicValidatorAddress(): string {
  const rawEnv = (import.meta.env.VITE_HIMEX_PUBLIC_VALIDATOR_ADDRESS as string | undefined)?.trim() || '';
  const isStale = (addr: string) => {
    const low = addr.toLowerCase();
    return low.startsWith(STALE_PUBLIC_VALIDATOR_PREFIX) && low.endsWith(STALE_PUBLIC_VALIDATOR_SUFFIX);
  };
  const envAddr = rawEnv && !isStale(rawEnv) ? rawEnv : '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_PUBLIC_VALIDATOR_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('publicValidator')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr) && !isStale(queryAddr)) {
    window.localStorage.setItem(STORAGE_PUBLIC_VALIDATOR_KEY, queryAddr);
    return queryAddr;
  }
  const saved = window.localStorage.getItem(STORAGE_PUBLIC_VALIDATOR_KEY)?.trim() || '';
  if (saved && isStale(saved)) {
    window.localStorage.removeItem(STORAGE_PUBLIC_VALIDATOR_KEY);
    return envAddr || DEFAULT_PUBLIC_VALIDATOR_ADDRESS;
  }
  return saved || envAddr || DEFAULT_PUBLIC_VALIDATOR_ADDRESS;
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
  geometricSum: '9.999734386011127185',
  blockTimeSeconds: 12,
  blocksPerYear: 2_628_000,
  halvingIntervalBlocks: 7_884_000,
  totalBlocks300Y: 788_400_000,
  totalSupplyHmx: 10_000_000_000,
  // Target 10B 3-Pool Distribution: 3B Community RPC/Explorer + 4B Validator + 3B Mining
  communityPoolCapHmx: 3_000_000_000,
  validatorPoolCapHmx: 4_000_000_000,
  miningPoolCapHmx: 3_000_000_000,
  // Upgraded 3-Pool 10B Genesis Vault metadata (0x0000...8101)
  poolCapHmx: 4_000_000_000,
  totalLockedCapHmx: 10_000_000_000,
  treasuryReserveHmx: 0,
  ownerBootstrapGasHmx: 0,
  genesisValidatorAllocHmx: 0,
  genesisBeaconStakeHmx: 128,
  genesisVaultCodeHash: '0xd05ec4308fdc13dd18fe03b1d2065443d98527f9a9a6c1e135f7e19c9f7d7144',
  // Validator 4B pool exact emission values
  era0BudgetHmx: '400010624.841765695246904246',
  era0BlockRewardHmx: '50.737014820112340848',
  era0BlockRewardWei: '50737014820112340848',
  era99BudgetHmx: '11805.379739661385449158',
  era99YearHmx: '3935.126579887128483053',
  era99DayHmx: '10.781168712019530091',
  era99BlockRewardHmx: '0.001497384543336045',
  // Community RPC & Explorer (3B) / Mining (3B) exact emission values
  pool3BEra0BudgetHmx: '300007968.631324',
  pool3BEra0YearHmx: '100002656.21',
  pool3BEra0DayHmx: '273979.88',
  pool3BEra0BlockRewardHmx: '38.05276112',
  pool3BEra99BudgetHmx: '8854.034805',
  pool3BEra99YearHmx: '2951.344935',
  pool3BEra99DayHmx: '8.085877',
  pool3BEra99BlockRewardHmx: '0.00112304',
  // Block Transaction Requirement (+1 every 10 days)
  txReqBase: 1,
  txReqStepDays: 10,
  txReqYear1: 37,
  txReqYear10: 366,
  txReqYear100: 3_651,
  txReqYear300: 10_951,
} as const;

export function computePoolEmission(poolCapHmx: number, periodIndex: number) {
  const n = Math.max(0, Math.min(EMISSION_300Y_CONFIG.totalEras - 1, Math.floor(periodIndex)));
  const geomSum = (1 - Math.pow(EMISSION_300Y_CONFIG.retentionFactor, EMISSION_300Y_CONFIG.totalEras)) / (1 - EMISSION_300Y_CONFIG.retentionFactor);
  const era0Budget = poolCapHmx / geomSum;
  const budgetHmx = era0Budget * Math.pow(EMISSION_300Y_CONFIG.retentionFactor, n);
  const perYearHmx = budgetHmx / EMISSION_300Y_CONFIG.halvingYears;
  const perDayHmx = budgetHmx / (EMISSION_300Y_CONFIG.halvingYears * 365);
  const perBlockHmx = budgetHmx / EMISSION_300Y_CONFIG.halvingIntervalBlocks;
  const cumulativeBeforeHmx = era0Budget * ((1 - Math.pow(EMISSION_300Y_CONFIG.retentionFactor, n)) / (1 - EMISSION_300Y_CONFIG.retentionFactor));
  const remainingAfterStartHmx = Math.max(0, poolCapHmx - cumulativeBeforeHmx);
  return {
    period: n,
    yearsLabel: `Y${n * 3 + 1}–${(n + 1) * 3}`,
    budgetHmx,
    perYearHmx,
    perDayHmx,
    perBlockHmx,
    remainingAfterStartHmx,
  };
}

export function computeRequiredTxPerBlock(elapsedDays: number): number {
  const safeDays = Math.max(0, Math.floor(Number.isFinite(elapsedDays) ? elapsedDays : 0));
  return EMISSION_300Y_CONFIG.txReqBase + Math.floor(safeDays / EMISSION_300Y_CONFIG.txReqStepDays);
}

export const QUANTUM_SECURITY_CONFIG = {
  signatureAlgorithm: 'ML-DSA-65 (NIST FIPS 204 / Dilithium3)',
  kemAlgorithm: 'ML-KEM-768 (NIST FIPS 203 / Kyber768)',
  hashBackupAlgorithm: 'SLH-DSA (NIST FIPS 205 / SPHINCS+)',
  commitmentHash: 'Keccak-256 / SHA-3-256 (128-bit Grover resistant)',
  publicKeyBytes: 1952,
  secretKeyBytes: 4032,
  signatureBytes: 3309,
} as const;

export const DEFAULT_EMISSION_VAULT_300Y_ADDRESS = '0x0000000000000000000000000000000000008101';
export const EMISSION_VAULT_300Y_POOL_CAP_HMX = EMISSION_300Y_CONFIG.poolCapHmx;
export const EMISSION_VAULT_300Y_YEARS = EMISSION_300Y_CONFIG.years;
const STORAGE_EMISSION_VAULT_300Y_KEY = 'himex_emission_vault_300y_address';

const STALE_VAULT_300Y_ADDRESSES = new Set([
  '0x06411ac137253738e2df8652b0d7fe88241b6b83', // previous non-genesis vault deployment (0 HMX)
  '0xe8b631accd98ea832b563159cf95a16bcadf53b7', // accidental duplicate vault deployment (0 HMX)
]);

export function getSavedEmissionVault300YAddress(): string {
  const rawEnv = (import.meta.env.VITE_HIMEX_EMISSION_VAULT_300Y_ADDRESS as string | undefined)?.trim() || '';
  const envAddr = rawEnv && !STALE_VAULT_300Y_ADDRESSES.has(rawEnv.toLowerCase()) ? rawEnv : '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_EMISSION_VAULT_300Y_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('vault300y')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr) && !STALE_VAULT_300Y_ADDRESSES.has(queryAddr.toLowerCase())) {
    window.localStorage.setItem(STORAGE_EMISSION_VAULT_300Y_KEY, queryAddr);
    return queryAddr;
  }
  const saved = window.localStorage.getItem(STORAGE_EMISSION_VAULT_300Y_KEY)?.trim() || '';
  if (saved && STALE_VAULT_300Y_ADDRESSES.has(saved.toLowerCase())) {
    window.localStorage.removeItem(STORAGE_EMISSION_VAULT_300Y_KEY);
    return envAddr || DEFAULT_EMISSION_VAULT_300Y_ADDRESS;
  }
  return saved || envAddr || DEFAULT_EMISSION_VAULT_300Y_ADDRESS;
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

export const DEFAULT_HMX_REFERENCE_PRICE_USD = '0.001';
export const DEFAULT_HMX_LAUNCH_FDV_USD = 10_000_000; // 10B HMX * $0.001

export const EIP1559_FEE_CONFIG = {
  client: 'go-ethereum (unmodified v1.14.12 · Cancun)',
  standard: 'EIP-1559 (Base Fee Burned + Priority Tip to Validator)',
  initialBaseFeeGwei: '1',
  initialBaseFeeWei: '1000000000',
  standardTransferGas: 21_000,
  estimatedTransferFeeHmx: '0.000021',
  baseFeeRule: 'Automatically burned every block (reduces supply over time)',
  priorityTipRule: 'Paid directly to Validator --suggested-fee-recipient',
} as const;

export const DEFAULT_GOVERNANCE_ADDRESS = '0x0c7bDEd902F6ce4AC0Ad070B361541618fA75500';
const STORAGE_GOVERNANCE_ADDRESS_KEY = 'himex_governance_timelock_address';

const STALE_GOVERNANCE_ADDRESSES = new Set([
  '0x56d2f080fd4f97ae437210da2b1e08e3b506db76', // Community Distributor V2 (not Governance)
]);

export function getSavedGovernanceAddress(): string {
  const rawEnv = (import.meta.env.VITE_HIMEX_GOVERNANCE_ADDRESS as string | undefined)?.trim() || '';
  const envAddr = rawEnv && !STALE_GOVERNANCE_ADDRESSES.has(rawEnv.toLowerCase()) ? rawEnv : '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_GOVERNANCE_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('governance')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr) && !STALE_GOVERNANCE_ADDRESSES.has(queryAddr.toLowerCase())) {
    window.localStorage.setItem(STORAGE_GOVERNANCE_ADDRESS_KEY, queryAddr);
    return queryAddr;
  }
  const saved = window.localStorage.getItem(STORAGE_GOVERNANCE_ADDRESS_KEY)?.trim() || '';
  if (saved && STALE_GOVERNANCE_ADDRESSES.has(saved.toLowerCase())) {
    window.localStorage.removeItem(STORAGE_GOVERNANCE_ADDRESS_KEY);
    return envAddr || DEFAULT_GOVERNANCE_ADDRESS;
  }
  return saved || envAddr || DEFAULT_GOVERNANCE_ADDRESS;
}

export function saveGovernanceAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_GOVERNANCE_ADDRESS_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_GOVERNANCE_ADDRESS_KEY);
  }
}

export const DEFAULT_COMMUNITY_DISTRIBUTOR_ADDRESS = '0x9D73D938c9940770b0378E94929AEb01Fdd21bDb';
export const DEFAULT_COMMUNITY_DISTRIBUTOR_V2_ADDRESS = '0x56d2f080Fd4F97aE437210Da2B1e08E3b506DB76';
const STORAGE_COMMUNITY_DISTRIBUTOR_KEY = 'himex_community_distributor_address';

export function getSavedCommunityDistributorAddress(): string {
  const envAddr = (import.meta.env.VITE_HIMEX_COMMUNITY_DISTRIBUTOR_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_COMMUNITY_DISTRIBUTOR_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('communityDistributor')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_COMMUNITY_DISTRIBUTOR_KEY, queryAddr);
    return queryAddr;
  }
  return window.localStorage.getItem(STORAGE_COMMUNITY_DISTRIBUTOR_KEY)?.trim() || envAddr || DEFAULT_COMMUNITY_DISTRIBUTOR_ADDRESS;
}

export function saveCommunityDistributorAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_COMMUNITY_DISTRIBUTOR_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_COMMUNITY_DISTRIBUTOR_KEY);
  }
}

export const DEFAULT_VALIDATOR_POOL_DISTRIBUTOR_ADDRESS = '0xbB2595a8b4e803E7249cCd821F74dBf488339e87';
const STORAGE_VALIDATOR_POOL_DISTRIBUTOR_KEY = 'himex_validator_pool_distributor_address';

export function getSavedValidatorPoolDistributorAddress(): string {
  const envAddr = (import.meta.env.VITE_HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ADDRESS as string | undefined)?.trim() || '';
  if (typeof window === 'undefined') return envAddr || DEFAULT_VALIDATOR_POOL_DISTRIBUTOR_ADDRESS;
  const params = new URLSearchParams(window.location.search);
  const queryAddr = params.get('validatorPoolDistributor')?.trim() || '';
  if (/^0x[0-9a-fA-F]{40}$/.test(queryAddr)) {
    window.localStorage.setItem(STORAGE_VALIDATOR_POOL_DISTRIBUTOR_KEY, queryAddr);
    return queryAddr;
  }
  return (
    window.localStorage.getItem(STORAGE_VALIDATOR_POOL_DISTRIBUTOR_KEY)?.trim() ||
    envAddr ||
    DEFAULT_VALIDATOR_POOL_DISTRIBUTOR_ADDRESS
  );
}

export function saveValidatorPoolDistributorAddress(address: string): void {
  if (typeof window === 'undefined') return;
  const trimmed = address.trim();
  if (trimmed) {
    window.localStorage.setItem(STORAGE_VALIDATOR_POOL_DISTRIBUTOR_KEY, trimmed);
  } else {
    window.localStorage.removeItem(STORAGE_VALIDATOR_POOL_DISTRIBUTOR_KEY);
  }
}

