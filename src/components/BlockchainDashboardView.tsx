import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BrowserProvider, JsonRpcProvider } from 'ethers';
import {
  ArrowLeftRight,
  ArrowUpRight,
  Check,
  Coins,
  Copy,
  ExternalLink,
  FileCode2,
  Globe,
  Pickaxe,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  DEFAULT_COMMUNITY_DISTRIBUTOR_ADDRESS,
  DEFAULT_COMMUNITY_DISTRIBUTOR_V2_ADDRESS,
  DEFAULT_DEPOSIT_CONTRACT_ADDRESS,
  DEFAULT_QUANTUM_SHIELD_ADDRESS,
  DEFAULT_WHMX_ADDRESS,
  EMISSION_300Y_CONFIG,
  PUBLIC_VALIDATOR_REQUIRED_USDT,
  TATA_CHAIN_CONFIG,
  buildExplorerUrl,
  getSavedDelegationAddress,
  getSavedEmissionVault300YAddress,
  getSavedGovernanceAddress,
  getSavedMinerAddress,
  getSavedPublicValidatorAddress,
  getSavedValidatorManagerAddress,
  getSavedValidatorPoolDistributorAddress,
  saveCommunityDistributorAddress,
  saveDelegationAddress,
  saveEmissionVault300YAddress,
  saveGovernanceAddress,
  saveMinerAddress,
  savePublicValidatorAddress,
  saveValidatorManagerAddress,
  saveValidatorPoolDistributorAddress,
} from '../config/chain';
import { EthereumProvider } from '../hooks/useMetaMask';
import {
  DashboardCustomLink,
  DashboardLinkCategory,
  ExplorerStats,
  HmxPriceSnapshot,
  TataExplorerClient,
  ValidatorRecord,
} from '../services/explorerClient';
import { formatGwei, formatGweiBalanceAsTata, formatTata, shortHash } from './Formatters';

interface BlockchainDashboardViewProps {
  client: TataExplorerClient;
  stats: ExplorerStats | null;
  hmxPrice: HmxPriceSnapshot | null;
  validators: ValidatorRecord[];
  loading: boolean;
  apiUrl: string;
  rpcUrl: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isTataNetwork: boolean;
  isReadOnly: boolean;
  onRefresh: () => void;
  onAddOrSwitchChain: () => Promise<void> | void;
  onNavigate: (view: 'mining' | 'transfer' | 'tokens' | 'contracts' | 'validators' | 'infrastructure') => void;
}

const GITHUB_REPO_URL = 'https://github.com/dinobandhut/HIMEX-Smart-Chain';
const GENESIS_VALIDATORS_COUNT = 4;
const GENESIS_VALIDATOR_STAKE_HMX = 32;
const GENESIS_BEACON_STAKE_HMX = GENESIS_VALIDATORS_COUNT * GENESIS_VALIDATOR_STAKE_HMX;
const OWNER_GENESIS_RESERVE_HMX = EMISSION_300Y_CONFIG.treasuryReserveHmx - GENESIS_BEACON_STAKE_HMX;

const LINK_CATEGORY_OPTIONS: Array<{ value: DashboardLinkCategory; label: string }> = [
  { value: 'official', label: 'Official' },
  { value: 'explorer', label: 'Explorer / RPC' },
  { value: 'social', label: 'Social' },
  { value: 'docs', label: 'Docs / Whitepaper' },
  { value: 'community', label: 'Community' },
  { value: 'other', label: 'Other' },
];

const LINK_CATEGORY_LABEL: Record<DashboardLinkCategory, string> = {
  official: 'Official',
  explorer: 'Explorer / RPC',
  social: 'Social',
  docs: 'Docs',
  community: 'Community',
  other: 'Other',
};

function isSafeDisplayUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('ipfs://')) {
    return /^ipfs:\/\/[a-zA-Z0-9._\-/]+$/.test(trimmed);
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function buildAddLinkSignMessage(params: {
  chainId: number;
  label: string;
  url: string;
  category: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Dashboard URL Add',
    `Chain ID: ${params.chainId}`,
    `Label: ${params.label}`,
    `URL: ${params.url}`,
    `Category: ${params.category}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

function buildDeleteLinkSignMessage(params: {
  chainId: number;
  id: string;
  issuedAt: number;
}): string {
  return [
    'HIMEX Smart Chain Dashboard URL Remove',
    `Chain ID: ${params.chainId}`,
    `Link ID: ${params.id}`,
    `Issued At: ${params.issuedAt}`,
  ].join('\n');
}

function CopyBtn({ value, label = 'Copy' }: { value: string; label?: string }) {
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
      className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-600 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
      aria-label={`Copy ${label}`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}

function formatUsdPrice(raw: string | number | null | undefined): string | null {
  const num = Number(raw);
  if (!Number.isFinite(num) || num <= 0) return null;
  if (num >= 1) {
    return `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
  }
  if (num >= 0.01) {
    return `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 6 })}`;
  }
  return `$${num.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 8 })}`;
}

function formatCompactUsd(num: number | null | undefined): string | null {
  if (typeof num !== 'number' || !Number.isFinite(num) || num <= 0) return null;
  if (num >= 1_000_000_000) return `$${(num / 1_000_000_000).toFixed(2)}B`;
  if (num >= 1_000_000) return `$${(num / 1_000_000).toFixed(2)}M`;
  if (num >= 1_000) return `$${(num / 1_000).toFixed(2)}K`;
  return `$${num.toFixed(2)}`;
}

function sanitizeErrorMessage(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : fallback;
  if (/<html|<!doctype|<\/body/i.test(raw)) {
    return fallback;
  }
  return raw.length > 220 ? fallback : raw;
}

interface ContractEntry {
  key: string;
  label: string;
  role: string;
  address: string;
}

export function BlockchainDashboardView({
  client,
  stats,
  hmxPrice,
  validators,
  loading,
  apiUrl,
  rpcUrl,
  walletAccount,
  activeProvider,
  isTataNetwork,
  isReadOnly,
  onRefresh,
  onAddOrSwitchChain,
  onNavigate,
}: BlockchainDashboardViewProps) {
  const [balances, setBalances] = useState<Record<string, string>>({});
  const [rpcLive, setRpcLive] = useState<boolean | null>(null);
  const [balanceRefreshing, setBalanceRefreshing] = useState(false);

  const [customLinks, setCustomLinks] = useState<DashboardCustomLink[]>([]);
  const [backendOwnerAddress, setBackendOwnerAddress] = useState<string>(TATA_CHAIN_CONFIG.ownerAddress);
  const [showAddLinkForm, setShowAddLinkForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newNote, setNewNote] = useState('');
  const [newCategory, setNewCategory] = useState<DashboardLinkCategory>('official');
  const [linkSubmitting, setLinkSubmitting] = useState(false);
  const [linkActionStatus, setLinkActionStatus] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const isOwnerConnected = useMemo(() => {
    if (!walletAccount || isReadOnly || !activeProvider) return false;
    const connected = walletAccount.toLowerCase();
    const configuredOwner = TATA_CHAIN_CONFIG.ownerAddress.toLowerCase();
    const apiOwner = backendOwnerAddress.toLowerCase();
    return connected === configuredOwner || connected === apiOwner;
  }, [walletAccount, isReadOnly, activeProvider, backendOwnerAddress]);

  const contracts = useMemo<ContractEntry[]>(() => {
    const entries: ContractEntry[] = [
      {
        key: 'vault300y',
        label: '1. Genesis 300Y Emission Vault (3-Pool)',
        role: '3B Community + 4B Validator + 3B Mining = 10B HMX locked',
        address: getSavedEmissionVault300YAddress(),
      },
      {
        key: 'owner',
        label: '2. Owner Wallet',
        role: '0 HMX genesis premine — live fee-recipient & initial deployer',
        address: TATA_CHAIN_CONFIG.ownerAddress,
      },
      {
        key: 'governance',
        label: '3. HimexGovernanceTimelock',
        role: '24h voting + 24h timelock community governance contract',
        address: getSavedGovernanceAddress(),
      },
      {
        key: 'delegation',
        label: '4. HimexValidatorDelegation (Pool 0)',
        role: 'Public HMX delegation & staking pool (4B HMX cap · 12% APR)',
        address: getSavedDelegationAddress(),
      },
      {
        key: 'validatorPoolDistributor',
        label: '5. HimexValidatorPoolDistributor (Pool 0)',
        role: 'Equal-split validator reward distributor (manual claim + 24h auto-payout)',
        address: getSavedValidatorPoolDistributorAddress(),
      },
      {
        key: 'miner',
        label: '6. HimexPoWMiner (Pool 1)',
        role: 'PoW / mobile mining reward pool (3B HMX cap)',
        address: getSavedMinerAddress(),
      },
      {
        key: 'communityV1',
        label: '7. Community Distributor V1 (Pool 2 Live)',
        role: 'Live RPC, Explorer & Full Node reward distributor',
        address: DEFAULT_COMMUNITY_DISTRIBUTOR_ADDRESS,
      },
      {
        key: 'communityV2',
        label: '8. Community Distributor V2 (Auto-Payout)',
        role: 'Upgraded 24h auto-push payoutAll() contract (pending 7d switch)',
        address: DEFAULT_COMMUNITY_DISTRIBUTOR_V2_ADDRESS,
      },
      {
        key: 'publicRegistry',
        label: '9. HimexPublicValidatorRegistry',
        role: `External validator bond registry ($${PUBLIC_VALIDATOR_REQUIRED_USDT.toLocaleString()} USDT eq.)`,
        address: getSavedPublicValidatorAddress(),
      },
      {
        key: 'validatorManager',
        label: '10. HimexValidatorManager',
        role: 'Validator reward accounting & management',
        address: getSavedValidatorManagerAddress(),
      },
      {
        key: 'depositContract',
        label: '11. DepositContract (Beacon PoS)',
        role: 'Consensus deposit contract (0x01 auto-withdrawal)',
        address: DEFAULT_DEPOSIT_CONTRACT_ADDRESS,
      },
      {
        key: 'quantumShield',
        label: '12. HimexQuantumShield',
        role: 'Post-quantum signature commitment verifier',
        address: DEFAULT_QUANTUM_SHIELD_ADDRESS,
      },
      {
        key: 'whmx',
        label: '13. WHMX (Wrapped HMX)',
        role: 'ERC-20 wrapped native HMX token contract',
        address: DEFAULT_WHMX_ADDRESS,
      },
    ];
    return entries.filter((e) => /^0x[0-9a-fA-F]{40}$/.test(e.address));
  }, []);

  const fetchCustomLinks = useCallback(async () => {
    try {
      const res = await client.getDashboardLinks();
      setCustomLinks(Array.isArray(res.links) ? res.links : []);
      if (res.ownerAddress && /^0x[0-9a-fA-F]{40}$/.test(res.ownerAddress)) {
        setBackendOwnerAddress(res.ownerAddress);
      }
    } catch {
      // Backend API may be offline or not upgraded yet; keep official URLs visible cleanly.
    }
  }, [client]);

  const fetchOnChainBalances = useCallback(async () => {
    if (!rpcUrl) return;
    setBalanceRefreshing(true);
    try {
      const provider = new JsonRpcProvider(rpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
        staticNetwork: true,
        batchMaxCount: 5,
      });
      const results = await Promise.allSettled(
        contracts.map((c) => provider.getBalance(c.address))
      );
      const next: Record<string, string> = {};
      let anySuccess = false;
      results.forEach((res, idx) => {
        if (res.status === 'fulfilled') {
          anySuccess = true;
          next[contracts[idx].key] = res.value.toString();
        }
      });
      setBalances(next);
      setRpcLive(anySuccess);
    } catch {
      setRpcLive(false);
    } finally {
      setBalanceRefreshing(false);
    }
  }, [rpcUrl, contracts]);

  useEffect(() => {
    void fetchOnChainBalances();
    void fetchCustomLinks();
  }, [fetchOnChainBalances, fetchCustomLinks]);

  useEffect(() => {
    if (!isOwnerConnected) {
      setShowAddLinkForm(false);
      setConfirmDeleteId(null);
      setLinkActionStatus(null);
    }
  }, [isOwnerConnected]);

  const handleAddCustomUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwnerConnected || !activeProvider) return;
    const label = newLabel.trim();
    const url = newUrl.trim();
    const note = newNote.trim();

    if (!label) {
      setLinkActionStatus({ kind: 'err', text: 'Please enter a label for this URL.' });
      return;
    }
    if (!isSafeDisplayUrl(url)) {
      setLinkActionStatus({
        kind: 'err',
        text: 'URL must start with https://, http://, or ipfs://',
      });
      return;
    }

    setLinkSubmitting(true);
    setLinkActionStatus(null);
    try {
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const issuedAt = Date.now();
      const message = buildAddLinkSignMessage({
        chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
        label,
        url,
        category: newCategory,
        issuedAt,
      });
      const signature = await signer.signMessage(message);
      const res = await client.addDashboardLink({
        label,
        url,
        note,
        category: newCategory,
        issuedAt,
        signature,
      });
      setCustomLinks((prev) => [...prev, res.link]);
      setNewLabel('');
      setNewUrl('');
      setNewNote('');
      setNewCategory('official');
      setShowAddLinkForm(false);
      setLinkActionStatus({ kind: 'ok', text: `Saved "${res.link.label}" to the public Dashboard.` });
    } catch (err) {
      setLinkActionStatus({
        kind: 'err',
        text: sanitizeErrorMessage(err, 'Failed to save URL. Check backend API connection and owner signature.'),
      });
    } finally {
      setLinkSubmitting(false);
    }
  };

  const handleDeleteCustomUrl = async (id: string, label: string) => {
    if (!isOwnerConnected || !activeProvider) return;
    setDeletingId(id);
    setLinkActionStatus(null);
    try {
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const issuedAt = Date.now();
      const message = buildDeleteLinkSignMessage({
        chainId: TATA_CHAIN_CONFIG.chainIdDecimal,
        id,
        issuedAt,
      });
      const signature = await signer.signMessage(message);
      await client.deleteDashboardLink(id, { issuedAt, signature });
      setCustomLinks((prev) => prev.filter((item) => item.id !== id));
      setConfirmDeleteId(null);
      setLinkActionStatus({ kind: 'ok', text: `Removed "${label}".` });
    } catch (err) {
      setLinkActionStatus({
        kind: 'err',
        text: sanitizeErrorMessage(err, 'Failed to remove URL. Check backend API connection and owner signature.'),
      });
    } finally {
      setDeletingId(null);
    }
  };

  const effectivePriceRaw = hmxPrice?.priceUsd ?? stats?.hmxMarketPriceUsd ?? stats?.hmxPriceUsdt ?? null;
  const effectivePriceNum = Number(effectivePriceRaw);
  const formattedPrice = formatUsdPrice(effectivePriceRaw);
  const change24h = hmxPrice?.change24hPct ?? stats?.hmxChange24hPct ?? null;
  const marketCapUsd = hmxPrice?.marketCapUsd ?? stats?.hmxMarketCapUsd ?? null;
  const fdvUsd =
    Number.isFinite(effectivePriceNum) && effectivePriceNum > 0
      ? effectivePriceNum * 10_000_000_000
      : null;
  const formattedCap = formatCompactUsd(marketCapUsd ?? fdvUsd);
  const capLabel = marketCapUsd ? 'Market Cap' : 'FDV (10B HMX)';
  const sourceLabel =
    hmxPrice?.sourceLabel ?? stats?.hmxPriceSourceLabel ?? (formattedPrice ? 'Chain Ref' : null);

  const activeValidatorsCount = useMemo(() => {
    if (stats && stats.activeValidators > 0) return stats.activeValidators;
    const activeFromList = validators.filter((v) =>
      String(v.status).toLowerCase().includes('active')
    ).length;
    return activeFromList > 0 ? activeFromList : stats ? stats.activeValidators : null;
  }, [stats, validators]);

  const totalStakedDisplay = useMemo(() => {
    if (stats && stats.totalStakedGwei && stats.totalStakedGwei !== '0') {
      return formatGweiBalanceAsTata(stats.totalStakedGwei);
    }
    if (validators.length > 0) {
      const sumGwei = validators.reduce(
        (acc, v) => acc + BigInt(v.effective_balance_gwei || v.balance_gwei || 0),
        0n
      );
      if (sumGwei > 0n) return formatGweiBalanceAsTata(sumGwei.toString());
    }
    return null;
  }, [stats, validators]);

  const builtInEndpointRows = [
    {
      label: 'JSON-RPC Endpoint',
      value: TATA_CHAIN_CONFIG.rpcUrl,
      href: null as string | null,
      note: 'Add to MetaMask / Trust Wallet / Web3 apps',
      ownerOnly: false,
    },
    {
      label: 'Block Explorer',
      value: TATA_CHAIN_CONFIG.explorerUrl,
      href: TATA_CHAIN_CONFIG.explorerUrl,
      note: 'Search blocks, transactions & addresses',
      ownerOnly: false,
    },
    {
      label: 'Ecosystem App & Portal',
      value: TATA_CHAIN_CONFIG.infoUrl,
      href: TATA_CHAIN_CONFIG.infoUrl,
      note: 'Dashboard, mining, transfers, tokens & validators',
      ownerOnly: false,
    },
    {
      label: 'Explorer REST API',
      value: apiUrl || `${TATA_CHAIN_CONFIG.explorerUrl}/api/v1`,
      href: null as string | null,
      note: 'Live chain stats, price feed & indexer endpoints',
      ownerOnly: true,
    },
    {
      label: 'Official Token Logo (HTTPS)',
      value: TATA_CHAIN_CONFIG.logoUrl,
      href: TATA_CHAIN_CONFIG.logoUrl,
      note: 'Pinata IPFS gateway PNG',
      ownerOnly: true,
    },
    {
      label: 'Official Token Logo (IPFS)',
      value: TATA_CHAIN_CONFIG.logoIpfsUri,
      href: null as string | null,
      note: 'Immutable content-addressed URI',
      ownerOnly: true,
    },
    {
      label: 'GitHub Repository',
      value: GITHUB_REPO_URL,
      href: GITHUB_REPO_URL,
      note: 'Source code, contracts & node setup',
      ownerOnly: true,
    },
  ].filter((row) => !row.ownerOnly || isOwnerConnected);

  const networkSpecs = [
    ['Network Name', TATA_CHAIN_CONFIG.chainName],
    ['Native Coin', `${TATA_CHAIN_CONFIG.nativeCurrency.name} (${TATA_CHAIN_CONFIG.nativeCurrency.symbol})`],
    ['Chain ID', `${TATA_CHAIN_CONFIG.chainIdDecimal} (${TATA_CHAIN_CONFIG.chainIdHex})`],
    ['Decimals', String(TATA_CHAIN_CONFIG.nativeCurrency.decimals)],
    ['Consensus Model', 'Proof of Stake (Beacon) + PoW Mining Ecosystem'],
    ['EVM Compatibility', 'Cancun / Shanghai (EIP-1559)'],
    ['Target Block Time', `${EMISSION_300Y_CONFIG.blockTimeSeconds} seconds`],
    ['Blocks Per Year', EMISSION_300Y_CONFIG.blocksPerYear.toLocaleString('en-US')],
    ['Total 300Y Blocks', EMISSION_300Y_CONFIG.totalBlocks300Y.toLocaleString('en-US')],
    ['Fixed Total Supply', `${TATA_CHAIN_CONFIG.totalSupply} ${TATA_CHAIN_CONFIG.nativeCurrency.symbol}`],
    ['Emission Duration', `${EMISSION_300Y_CONFIG.years} Years (${EMISSION_300Y_CONFIG.totalEras} periods)`],
    ['Reward Reduction', `${EMISSION_300Y_CONFIG.decayPercentPerPeriod}% every ${EMISSION_300Y_CONFIG.halvingYears} Years (×${EMISSION_300Y_CONFIG.retentionFactor})`],
    ['Period 0 (3B Community / Mining)', `${Number(EMISSION_300Y_CONFIG.pool3BEra0BlockRewardHmx).toFixed(6)} HMX / block`],
    ['Period 0 (4B Validator)', `${Number(EMISSION_300Y_CONFIG.era0BlockRewardHmx).toFixed(6)} HMX / block`],
    ['300th Year (3B / 4B)', `${Number(EMISSION_300Y_CONFIG.pool3BEra99YearHmx).toLocaleString('en-US', { maximumFractionDigits: 2 })} / ${Number(EMISSION_300Y_CONFIG.era99YearHmx).toLocaleString('en-US', { maximumFractionDigits: 2 })} HMX/yr`],
    ['Period 99 Block (3B / 4B)', `${Number(EMISSION_300Y_CONFIG.pool3BEra99BlockRewardHmx).toFixed(6)} / ${Number(EMISSION_300Y_CONFIG.era99BlockRewardHmx).toFixed(6)} HMX`],
    ['Tx Required Per Block', `Starts at ${EMISSION_300Y_CONFIG.txReqBase} tx, +1 every ${EMISSION_300Y_CONFIG.txReqStepDays} days`],
    ['Tx/Block Req at Year 300', `${EMISSION_300Y_CONFIG.txReqYear300.toLocaleString('en-US')} txs / block`],
    ['Genesis Validators', `${GENESIS_VALIDATORS_COUNT} × ${GENESIS_VALIDATOR_STAKE_HMX} HMX (${GENESIS_BEACON_STAKE_HMX} HMX total)`],
    ['Transfer Gas Fee Ref', `$${stats?.transferFeeUsdt ?? '0.000001'} USDT`],
    ['Public Validator Bond', `$${PUBLIC_VALIDATOR_REQUIRED_USDT.toLocaleString('en-US')} USDT eq. HMX`],
    ['Owner Wallet', shortHash(TATA_CHAIN_CONFIG.ownerAddress, 10, 8)],
  ];

  const walletSetupRows = [
    { label: 'Network Name', value: TATA_CHAIN_CONFIG.chainName },
    { label: 'New RPC URL', value: TATA_CHAIN_CONFIG.rpcUrl },
    { label: 'Chain ID', value: String(TATA_CHAIN_CONFIG.chainIdDecimal) },
    { label: 'Currency Symbol', value: TATA_CHAIN_CONFIG.nativeCurrency.symbol },
    { label: 'Block Explorer URL', value: TATA_CHAIN_CONFIG.explorerUrl },
  ];

  const supplyAllocations = [
    {
      label: 'Community RPC & Explorer Pool (300Y)',
      amount: `${EMISSION_300Y_CONFIG.communityPoolCapHmx.toLocaleString('en-US')} HMX`,
      pct: '30.00%',
      widthPct: 30,
      barClass: 'bg-teal-700',
      note: 'External public RPC, Explorer, Full & Archive nodes (not owner server)',
    },
    {
      label: 'Validator Pool (300Y)',
      amount: `${EMISSION_300Y_CONFIG.validatorPoolCapHmx.toLocaleString('en-US')} HMX`,
      pct: '40.00%',
      widthPct: 40,
      barClass: 'bg-slate-900',
      note: 'PoS block creation, verification, staking & network security',
    },
    {
      label: 'Mining Pool (300Y)',
      amount: `${EMISSION_300Y_CONFIG.miningPoolCapHmx.toLocaleString('en-US')} HMX`,
      pct: '30.00%',
      widthPct: 30,
      barClass: 'bg-emerald-600',
      note: 'PoW miners, mining pools & difficulty adjustment (fixed cap)',
    },
  ];

  const quickTools = [
    {
      key: 'mining' as const,
      title: 'Mine HMX',
      desc: 'CPU/mobile PoW mining & auto-claim rewards',
      Icon: Pickaxe,
    },
    {
      key: 'transfer' as const,
      title: 'Send / Receive',
      desc: 'Transfer native HMX or view wallet QR code',
      Icon: ArrowLeftRight,
    },
    {
      key: 'tokens' as const,
      title: 'Tokens / Coins',
      desc: 'Inspect ERC-20 tokens deployed on HIMEX',
      Icon: Coins,
    },
    {
      key: 'contracts' as const,
      title: 'Contracts',
      desc: 'Verify & interact with smart contracts',
      Icon: FileCode2,
    },
    {
      key: 'validators' as const,
      title: 'Validators',
      desc: 'Delegation, public validators & 300Y Vault',
      Icon: ShieldCheck,
    },
    {
      key: 'infrastructure' as const,
      title: 'Community Infrastructure',
      desc: '3B RPC/Explorer rewards & Quantum Shield',
      Icon: Server,
    },
  ];

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
        <div className="flex items-start sm:items-center gap-4">
          <img
            src={TATA_CHAIN_CONFIG.logoUrl}
            alt={TATA_CHAIN_CONFIG.chainName}
            className="w-12 h-12 sm:w-14 sm:h-14 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {TATA_CHAIN_CONFIG.chainName} Dashboard
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 font-mono">
              <span>Chain ID {TATA_CHAIN_CONFIG.chainIdDecimal} ({TATA_CHAIN_CONFIG.chainIdHex})</span>
              <span aria-hidden="true">·</span>
              <span>Native {TATA_CHAIN_CONFIG.nativeCurrency.symbol}</span>
              <span aria-hidden="true">·</span>
              <span>Fixed Cap {TATA_CHAIN_CONFIG.totalSupply} HMX</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void onAddOrSwitchChain()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>
              {isTataNetwork && !isReadOnly ? 'Chain 810161 Active' : 'Add HMX to Wallet'}
            </span>
          </button>

          <a
            href={TATA_CHAIN_CONFIG.explorerUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
          >
            <span>Open Explorer</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>

          <button
            type="button"
            onClick={() => {
              onRefresh();
              void fetchOnChainBalances();
              void fetchCustomLinks();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md transition-colors whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading || balanceRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Live Price & Key Metrics */}
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={TATA_CHAIN_CONFIG.logoUrl}
              alt="HMX"
              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <div>
              <div className="text-xs font-medium text-slate-500">HMX Live Price (USD)</div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-2.5">
                <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
                  {loading && !formattedPrice ? '...' : formattedPrice ?? '—'}
                </span>
                {typeof change24h === 'number' && Number.isFinite(change24h) && (
                  <span
                    className={`text-xs font-mono font-semibold tabular-nums ${
                      change24h >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {change24h >= 0 ? '+' : ''}
                    {change24h.toFixed(2)}% (24h)
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs">
            {formattedCap && (
              <div>
                <div className="text-slate-500">{capLabel}</div>
                <div className="mt-0.5 font-mono font-semibold tabular-nums text-slate-900">
                  {formattedCap}
                </div>
              </div>
            )}
            <div>
              <div className="text-slate-500">Price Feed</div>
              <div className="mt-0.5 font-medium text-slate-900">
                {sourceLabel ?? 'Awaiting Listing'}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="text-xs font-medium text-slate-500">Latest Block Height</div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {loading && !stats ? '...' : stats && stats.latestBlock >= 0 ? `#${stats.latestBlock.toLocaleString()}` : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Finalized: {stats ? `#${stats.finalizedBlock.toLocaleString()}` : '—'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="text-xs font-medium text-slate-500">Consensus Finality</div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {loading && !stats ? '...' : stats ? `Epoch ${stats.finalizedEpoch}` : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Justified: {stats ? `Epoch ${stats.justifiedEpoch}` : '—'}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="text-xs font-medium text-slate-500">Gas Price &amp; Transfer Fee</div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {loading && !stats ? '...' : stats ? formatGwei(stats.gasPriceWei) : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Transfer Fee: ${stats?.transferFeeUsdt ?? '0.000001'} USDT
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="text-xs font-medium text-slate-500">Active Validators</div>
            <div className="mt-2 text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {loading && activeValidatorsCount === null
                ? '...'
                : activeValidatorsCount !== null
                  ? activeValidatorsCount.toLocaleString()
                  : '—'}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              Staked: {totalStakedDisplay ?? '—'}
            </div>
          </div>
        </div>

        {!loading && !stats && rpcLive === false && (
          <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 text-xs text-amber-900">
            Live node telemetry is temporarily unreachable. Static chain specifications and contract addresses remain shown below; click Refresh once the API/RPC endpoint is back online.
          </div>
        )}
      </div>

      {/* 300-Year Tokenomics & Fixed Supply Split */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              300-Year Tokenomics &amp; Fixed Supply Allocation
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              3-Pool 300Y Model: 3B Community RPC &amp; Explorer + 4B Validator + 3B Mining = 10B HMX · R(n) = R₀ × 0.90ⁿ (−10% every 3 years) · Tx req +1 every 10 days.
            </p>
          </div>
          <span className="text-xs font-mono font-semibold text-slate-800">
            Cap: {TATA_CHAIN_CONFIG.totalSupply} HMX
          </span>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          <div className="w-full h-4 rounded overflow-hidden flex bg-slate-100 border border-slate-200" aria-label="HMX supply allocation chart">
            {supplyAllocations.map((item) => (
              <div
                key={item.label}
                style={{ width: `${item.widthPct}%` }}
                className={`${item.barClass} h-full`}
                title={`${item.label}: ${item.amount} (${item.pct})`}
              />
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {supplyAllocations.map((item) => (
              <div
                key={item.label}
                className="border border-slate-200 rounded-md p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className={`w-2.5 h-2.5 rounded-sm mt-1 shrink-0 ${item.barClass}`} />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{item.note}</div>
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-slate-100">
                  <div className="text-sm font-mono font-semibold tabular-nums text-slate-900">
                    {item.amount}
                  </div>
                  <div className="text-xs font-mono text-slate-500">{item.pct}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div className="text-xs font-semibold text-slate-800">
              3-Year Emission Curve — Community 3B · Validator 4B · Mining 3B (R(n) = R₀ × 0.90ⁿ)
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              {[0, 1, 10, 99].map((n) => {
                const r0_3b = Number(EMISSION_300Y_CONFIG.pool3BEra0BudgetHmx);
                const r0_4b = Number(EMISSION_300Y_CONFIG.era0BudgetHmx);
                const b3 = r0_3b * Math.pow(0.9, n);
                const b4 = r0_4b * Math.pow(0.9, n);
                const blk3 = b3 / EMISSION_300Y_CONFIG.halvingIntervalBlocks;
                const blk4 = b4 / EMISSION_300Y_CONFIG.halvingIntervalBlocks;
                const fmt = (v: number) =>
                  v >= 1_000_000
                    ? `${(v / 1_000_000).toFixed(2)}M`
                    : v.toLocaleString('en-US', { maximumFractionDigits: 2 });
                return (
                  <div key={n} className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1">
                    <div className="text-[11px] text-slate-500">
                      Period #{n} (Y{n * 3 + 1}–{(n + 1) * 3})
                    </div>
                    <div className="font-mono text-[11px] text-teal-800">
                      3B: {fmt(b3)} ({blk3.toFixed(n === 99 ? 6 : 4)}/blk)
                    </div>
                    <div className="font-mono text-[11px] text-slate-900">
                      4B: {fmt(b4)} ({blk4.toFixed(n === 99 ? 6 : 4)}/blk)
                    </div>
                  </div>
                );
              })}
            </div>
            <div className="text-[11px] text-slate-600 font-mono">
              Exact 3-Pool Genesis Split: 3B Community RPC &amp; Explorer + 3B Mining + 4B Validator (3,999,999,872 vault + 128 Beacon stake) = 10,000,000,000 HMX (0 HMX owner premine). Tx Req/Block: Day 0 = 1, Day 10 = 2, Year 1 = 37, Year 300 = {EMISSION_300Y_CONFIG.txReqYear300.toLocaleString('en-US')}.
            </div>
          </div>
        </div>
      </section>

      {/* Network Specs & Official Endpoints (+ Owner-Only Hidden Add URL Control) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        <div className="space-y-6">
          {/* Core Blockchain Specifications */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">Core Blockchain Parameters</h2>
            </div>
            <dl className="divide-y divide-slate-100 text-xs sm:text-sm">
              {networkSpecs.map(([label, value]) => (
                <div key={label} className="px-5 py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500">{label}</dt>
                  <dd className="font-mono font-medium text-slate-900 text-right">{value}</dd>
                </div>
              ))}
            </dl>
          </section>

          {/* Manual Wallet Configuration */}
          <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Manual Wallet Setup (MetaMask / Trust Wallet)
              </h2>
            </div>
            <div className="divide-y divide-slate-100">
              {walletSetupRows.map((row) => (
                <div key={row.label} className="px-5 py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs text-slate-500">{row.label}</div>
                    <div className="font-mono text-xs sm:text-sm font-medium text-slate-900 break-all">
                      {row.value}
                    </div>
                  </div>
                  <CopyBtn value={row.value} label="Copy" />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Official URLs & Owner-Added Resources */}
        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Globe className="w-4 h-4 text-slate-400 shrink-0" />
              <h2 className="text-base font-semibold text-slate-900 truncate">
                Official Network Endpoints &amp; URLs
              </h2>
            </div>

            {isOwnerConnected && (
              <button
                type="button"
                onClick={() => {
                  setShowAddLinkForm((v) => !v);
                  setLinkActionStatus(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                {showAddLinkForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                <span>{showAddLinkForm ? 'Cancel' : 'Add URL'}</span>
              </button>
            )}
          </div>

          {/* Strictly hidden unless the owner wallet is connected */}
          {isOwnerConnected && showAddLinkForm && (
            <form
              onSubmit={handleAddCustomUrl}
              className="px-5 py-4 bg-slate-50 border-b border-slate-200 space-y-3"
            >
              <div className="text-xs font-medium text-slate-700">
                Owner Wallet Verified ({shortHash(walletAccount, 6, 4)}) — Sign to publish a new URL for all visitors
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Label</label>
                  <input
                    type="text"
                    required
                    maxLength={80}
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g. Telegram, Whitepaper, DEX"
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-600 mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as DashboardLinkCategory)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                  >
                    {LINK_CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  URL (https://, http://, or ipfs://)
                </label>
                <input
                  type="text"
                  required
                  maxLength={500}
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 mb-1">
                  Short Description (optional)
                </label>
                <input
                  type="text"
                  maxLength={200}
                  value={newNote}
                  onChange={(e) => setNewNote(e.target.value)}
                  placeholder="Official community channel, documentation, etc."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddLinkForm(false);
                    setLinkActionStatus(null);
                  }}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md"
                >
                  Close
                </button>
                <button
                  type="submit"
                  disabled={linkSubmitting}
                  className="px-4 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
                >
                  {linkSubmitting ? 'Signing & Saving...' : 'Sign & Save URL'}
                </button>
              </div>
            </form>
          )}

          {isOwnerConnected && linkActionStatus && (
            <div
              className={`px-5 py-2.5 text-xs border-b ${
                linkActionStatus.kind === 'ok'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-red-50 border-red-200 text-red-700'
              }`}
            >
              {linkActionStatus.text}
            </div>
          )}

          <div className="divide-y divide-slate-100">
            {builtInEndpointRows.map((row) => (
              <div key={row.label} className="px-5 py-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700">{row.label}</span>
                  <div className="flex items-center gap-1.5">
                    {row.href && (
                      <a
                        href={row.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-700 hover:text-teal-900 border border-slate-200 rounded bg-white hover:bg-slate-50"
                      >
                        <span>Open</span>
                        <ArrowUpRight className="w-3 h-3" />
                      </a>
                    )}
                    <CopyBtn value={row.value} label="Copy" />
                  </div>
                </div>
                <div className="font-mono text-xs text-slate-900 break-all">{row.value}</div>
                <div className="text-[11px] text-slate-500">{row.note}</div>
              </div>
            ))}

            {customLinks.map((item) => {
              const canOpen =
                isSafeDisplayUrl(item.url) &&
                (item.url.startsWith('https://') || item.url.startsWith('http://'));
              return (
                <div key={item.id} className="px-5 py-3.5 space-y-1.5 bg-slate-50/40">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-xs font-medium text-slate-900 truncate">
                        {item.label}
                      </span>
                      <span className="text-[10px] font-medium text-slate-500 uppercase tracking-wide shrink-0">
                        {LINK_CATEGORY_LABEL[item.category] ?? 'Link'}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {canOpen && (
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-700 hover:text-teal-900 border border-slate-200 rounded bg-white hover:bg-slate-50"
                        >
                          <span>Open</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </a>
                      )}
                      <CopyBtn value={item.url} label="Copy" />
                      {isOwnerConnected &&
                        (confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingId === item.id}
                              onClick={() => void handleDeleteCustomUrl(item.id, item.label)}
                              className="px-2 py-1 text-xs font-medium text-white bg-red-700 hover:bg-red-800 disabled:opacity-50 rounded"
                            >
                              {deletingId === item.id ? '...' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 rounded"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            aria-label={`Remove ${item.label}`}
                            className="inline-flex items-center p-1 text-slate-400 hover:text-red-700 border border-slate-200 rounded bg-white hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        ))}
                    </div>
                  </div>
                  <div className="font-mono text-xs text-slate-900 break-all">{item.url}</div>
                  {item.note && <div className="text-[11px] text-slate-500">{item.note}</div>}
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Official Protocol & Contract Addresses */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Official Protocol &amp; Smart Contract Addresses ({contracts.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              All live Chain 810161 addresses listed row by row. Balances queried directly from {rpcUrl}.
            </p>
          </div>
          <button
            type="button"
            disabled={balanceRefreshing}
            onClick={() => void fetchOnChainBalances()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${balanceRefreshing ? 'animate-spin' : ''}`} />
            <span>{balanceRefreshing ? 'Loading...' : 'Load All'}</span>
          </button>
        </div>

        {/* Mobile stacked rows (zero horizontal clipping) */}
        <div className="md:hidden divide-y divide-slate-200">
          {contracts.map((item) => {
            const balWei = balances[item.key];
            const explorerLink = buildExplorerUrl({ address: item.address.toLowerCase() });
            return (
              <div key={item.key} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900">{item.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{item.role}</div>
                  </div>
                  <div className="font-mono text-xs font-semibold tabular-nums text-emerald-800 whitespace-nowrap shrink-0">
                    {balWei !== undefined ? formatTata(balWei, 4) : '—'}
                  </div>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded px-2.5 py-1.5 font-mono text-[11px] text-slate-800 break-all">
                  {item.address}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(() => {
                    const loadMap: Record<string, () => void> = {
                      vault300y: () => { saveEmissionVault300YAddress(item.address); onNavigate('validators'); },
                      governance: () => { saveGovernanceAddress(item.address); onNavigate('infrastructure'); },
                      delegation: () => { saveDelegationAddress(item.address); onNavigate('validators'); },
                      validatorPoolDistributor: () => { saveValidatorPoolDistributorAddress(item.address); onNavigate('validators'); },
                      miner: () => { saveMinerAddress(item.address); onNavigate('mining'); },
                      communityV1: () => { saveCommunityDistributorAddress(item.address); onNavigate('infrastructure'); },
                      communityV2: () => { saveCommunityDistributorAddress(item.address); onNavigate('infrastructure'); },
                      publicRegistry: () => { savePublicValidatorAddress(item.address); onNavigate('validators'); },
                      validatorManager: () => { saveValidatorManagerAddress(item.address); onNavigate('validators'); },
                      whmx: () => onNavigate('tokens'),
                    };
                    const loader = loadMap[item.key];
                    return loader ? (
                      <button
                        type="button"
                        onClick={loader}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded whitespace-nowrap"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Load</span>
                      </button>
                    ) : null;
                  })()}
                  <CopyBtn value={item.address} label="Copy" />
                  <a
                    href={explorerLink}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-teal-700 hover:text-teal-900 border border-slate-200 rounded bg-white hover:bg-slate-50 whitespace-nowrap"
                  >
                    <span>Explorer</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            );
          })}
        </div>

        {/* Desktop row-by-row table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-5 font-medium">Contract / Wallet</th>
                <th className="py-2.5 px-4 font-medium">Address</th>
                <th className="py-2.5 px-4 font-medium text-right">On-Chain Balance</th>
                <th className="py-2.5 px-5 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts.map((item) => {
                const balWei = balances[item.key];
                const explorerLink = buildExplorerUrl({ address: item.address.toLowerCase() });
                return (
                  <tr key={item.key} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 align-top">
                      <div className="font-medium text-slate-900">{item.label}</div>
                      <div className="text-xs text-slate-500 mt-0.5">{item.role}</div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-800 align-top">
                      {item.address}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-slate-900 align-top whitespace-nowrap">
                      {balWei !== undefined ? formatTata(balWei, 4) : '—'}
                    </td>
                    <td className="py-3.5 px-5 text-right align-top">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {(() => {
                          const loadMap: Record<string, () => void> = {
                            vault300y: () => { saveEmissionVault300YAddress(item.address); onNavigate('validators'); },
                            governance: () => { saveGovernanceAddress(item.address); onNavigate('infrastructure'); },
                            delegation: () => { saveDelegationAddress(item.address); onNavigate('validators'); },
                            validatorPoolDistributor: () => { saveValidatorPoolDistributorAddress(item.address); onNavigate('validators'); },
                            miner: () => { saveMinerAddress(item.address); onNavigate('mining'); },
                            communityV1: () => { saveCommunityDistributorAddress(item.address); onNavigate('infrastructure'); },
                            communityV2: () => { saveCommunityDistributorAddress(item.address); onNavigate('infrastructure'); },
                            publicRegistry: () => { savePublicValidatorAddress(item.address); onNavigate('validators'); },
                            validatorManager: () => { saveValidatorManagerAddress(item.address); onNavigate('validators'); },
                            whmx: () => onNavigate('tokens'),
                          };
                          const loader = loadMap[item.key];
                          return loader ? (
                            <button
                              type="button"
                              onClick={loader}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded whitespace-nowrap"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Load</span>
                            </button>
                          ) : null;
                        })()}
                        <CopyBtn value={item.address} label="Copy" />
                        <a
                          href={explorerLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-teal-700 hover:text-teal-900 border border-slate-200 rounded bg-white hover:bg-slate-50 whitespace-nowrap"
                        >
                          <span>Explorer</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Quick Tools Navigation */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-slate-900">HIMEX Apps &amp; Tools</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {quickTools.map(({ key, title, desc, Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => onNavigate(key)}
              className="text-left bg-white border border-slate-200 hover:border-teal-600 rounded-lg p-4 transition-colors group"
            >
              <div className="w-8 h-8 rounded-md bg-teal-50 text-teal-700 flex items-center justify-center mb-3 group-hover:bg-teal-700 group-hover:text-white transition-colors">
                <Icon className="w-4 h-4" />
              </div>
              <div className="text-sm font-semibold text-slate-900">{title}</div>
              <div className="text-xs text-slate-500 mt-1">{desc}</div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
