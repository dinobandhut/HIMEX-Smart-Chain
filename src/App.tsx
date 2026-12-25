import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Boxes,
  Coins,
  ExternalLink,
  FileCode2,
  LayoutDashboard,
  ListOrdered,
  Menu,
  Pickaxe,
  RefreshCw,
  Search,
  Server,
  Settings2,
  ShieldCheck,
  Wallet,
  X,
} from 'lucide-react';
import {
  SiteMode,
  TATA_CHAIN_CONFIG,
  buildExplorerUrl,
  buildPortalUrl,
  getSavedEndpoints,
  getSiteMode,
  saveEndpoints,
} from './config/chain';
import { useMetaMask } from './hooks/useMetaMask';
import {
  AddressDetail,
  ExplorerBlock,
  ExplorerLog,
  ExplorerStats,
  ExplorerTransaction,
  HmxPriceSnapshot,
  TataExplorerClient,
  ValidatorRecord,
  VerifiedContractSummary,
} from './services/explorerClient';
import {
  AddressDetailView,
  BlockDetailView,
  BlocksTableView,
  OverviewSection,
  TransactionDetailView,
  TransactionsTableView,
} from './components/OverviewAndTables';
import { ContractsView, ValidatorsView } from './components/ContractsAndValidators';
import { ConnectWalletModal } from './components/ConnectWalletModal';
import { TokenTransferView } from './components/TokenTransferView';
import { MiningView } from './components/MiningView';
import { TokensView } from './components/TokensView';
import { BlockchainDashboardView } from './components/BlockchainDashboardView';
import { CommunityInfrastructureView } from './components/CommunityInfrastructureView';
import { shortHash } from './components/Formatters';

type ActiveRoute =
  | { view: 'overview' }
  | { view: 'blocks' }
  | { view: 'block'; id: string }
  | { view: 'transactions' }
  | { view: 'tx'; hash: string }
  | { view: 'address'; address: string }
  | { view: 'contracts' }
  | { view: 'tokens' }
  | { view: 'validators' }
  | { view: 'transfer'; recipient?: string }
  | { view: 'dashboard' }
  | { view: 'mining' }
  | { view: 'infrastructure' };

const EXPLORER_VIEWS = new Set<ActiveRoute['view']>(['overview', 'blocks', 'block', 'transactions', 'tx', 'address']);
const PORTAL_VIEWS = new Set<ActiveRoute['view']>(['dashboard', 'mining', 'transfer', 'tokens', 'contracts', 'validators', 'infrastructure']);

function isRouteAllowed(view: ActiveRoute['view'], siteMode: SiteMode): boolean {
  if (siteMode === 'explorer') return EXPLORER_VIEWS.has(view);
  if (siteMode === 'portal') return PORTAL_VIEWS.has(view);
  return true;
}

function getDefaultRoute(siteMode: SiteMode): ActiveRoute {
  return siteMode === 'portal' ? { view: 'dashboard' } : { view: 'overview' };
}

function routeToQuery(nextRoute: ActiveRoute): Record<string, string> {
  if (nextRoute.view === 'block') return { block: nextRoute.id };
  if (nextRoute.view === 'tx') return { tx: nextRoute.hash };
  if (nextRoute.view === 'address') return { address: nextRoute.address };
  if (nextRoute.view === 'transfer' && nextRoute.recipient) {
    return { view: 'transfer', to: nextRoute.recipient };
  }
  return { view: nextRoute.view };
}

function getInitialRoute(siteMode: SiteMode): ActiveRoute {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);
    const host = window.location.hostname.toLowerCase();
    const isLiveExplorerHost = host === 'explorerhimex.duckdns.org';
    const isLivePortalHost = host === 'himex.duckdns.org';

    const blockParam = params.get('block')?.trim();
    const txParam = params.get('tx')?.trim();
    const addressParam = params.get('address')?.trim();
    const viewParam = params.get('view')?.trim().toLowerCase();

    let requested: ActiveRoute | null = null;
    if (blockParam && /^\d+$/.test(blockParam)) {
      requested = { view: 'block', id: blockParam };
    } else if (txParam && /^0x[0-9a-fA-F]{64}$/.test(txParam)) {
      requested = { view: 'tx', hash: txParam.toLowerCase() };
    } else if (addressParam && /^0x[0-9a-fA-F]{40}$/.test(addressParam)) {
      requested = { view: 'address', address: addressParam.toLowerCase() };
    } else if (params.get('miner')) {
      requested = { view: 'mining' };
    } else if (params.get('delegation') || params.get('publicValidator') || params.get('vault300y')) {
      requested = { view: 'validators' };
    } else if (viewParam) {
      if (viewParam === 'transfer') {
        const toParam = params.get('to')?.trim();
        requested = toParam && /^0x[0-9a-fA-F]{40}$/.test(toParam)
          ? { view: 'transfer', recipient: toParam }
          : { view: 'transfer' };
      } else if (
        viewParam === 'overview' ||
        viewParam === 'dashboard' ||
        viewParam === 'blocks' ||
        viewParam === 'transactions' ||
        viewParam === 'contracts' ||
        viewParam === 'tokens' ||
        viewParam === 'validators' ||
        viewParam === 'mining' ||
        viewParam === 'infrastructure'
      ) {
        requested = { view: viewParam };
      }
    }

    if (requested) {
      if (isRouteAllowed(requested.view, siteMode)) {
        return requested;
      }
      if (isLiveExplorerHost && PORTAL_VIEWS.has(requested.view)) {
        const query = Object.fromEntries(params.entries());
        window.location.replace(buildPortalUrl(query));
        return { view: 'overview' };
      }
      if (isLivePortalHost && EXPLORER_VIEWS.has(requested.view)) {
        const query = Object.fromEntries(params.entries());
        window.location.replace(buildExplorerUrl(query));
        return { view: 'dashboard' };
      }
    }
  }
  return getDefaultRoute(siteMode);
}

export default function App() {
  const siteMode = useMemo(() => getSiteMode(), []);
  const brandLabel = siteMode === 'portal' ? TATA_CHAIN_CONFIG.chainName : TATA_CHAIN_CONFIG.explorerName;
  const initialEndpoints = useMemo(() => getSavedEndpoints(), []);
  const [rpcUrl, setRpcUrl] = useState(initialEndpoints.rpcUrl);
  const [apiUrl, setApiUrl] = useState(initialEndpoints.apiUrl);
  const [showConfig, setShowConfig] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [draftRpc, setDraftRpc] = useState(initialEndpoints.rpcUrl);
  const [draftApi, setDraftApi] = useState(initialEndpoints.apiUrl);

  const [route, setRoute] = useState<ActiveRoute>(() => getInitialRoute(siteMode));
  const [searchQuery, setSearchQuery] = useState('');
  const [searchError, setSearchError] = useState<string | null>(null);

  const [stats, setStats] = useState<ExplorerStats | null>(null);
  const [hmxPrice, setHmxPrice] = useState<HmxPriceSnapshot | null>(null);
  const [blocks, setBlocks] = useState<ExplorerBlock[]>([]);
  const [transactions, setTransactions] = useState<ExplorerTransaction[]>([]);
  const [contracts, setContracts] = useState<VerifiedContractSummary[]>([]);
  const [validators, setValidators] = useState<ValidatorRecord[]>([]);

  const [blockDetail, setBlockDetail] = useState<{ block: ExplorerBlock; transactions: ExplorerTransaction[] } | null>(null);
  const [txDetail, setTxDetail] = useState<{ transaction: ExplorerTransaction; logs: ExplorerLog[] } | null>(null);
  const [addressDetail, setAddressDetail] = useState<AddressDetail | null>(null);

  const [loading, setLoading] = useState(true);
  const [nodeError, setNodeError] = useState<string | null>(null);

  const client = useMemo(() => new TataExplorerClient(apiUrl, rpcUrl), [apiUrl, rpcUrl]);
  const wallet = useMetaMask(rpcUrl);

  const isChainOwner = useMemo(() => {
    if (!wallet.account || wallet.isReadOnly) return false;
    return wallet.account.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase();
  }, [wallet.account, wallet.isReadOnly]);

  useEffect(() => {
    if (!isChainOwner && showConfig) {
      setShowConfig(false);
    }
  }, [isChainOwner, showConfig]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setNodeError(null);
    try {
      if (route.view === 'overview' || route.view === 'blocks' || route.view === 'transactions') {
        const [s, b, t, p] = await Promise.all([
          client.getStats(),
          client.getBlocks(20),
          client.getTransactions(20).catch(() => []),
          route.view === 'overview' ? client.getHmxPrice() : Promise.resolve(null),
        ]);
        setStats(s);
        setBlocks(b);
        setTransactions(t);
        if (p) setHmxPrice(p);
      } else if (route.view === 'dashboard') {
        const [s, p, v] = await Promise.all([
          client.getStats().catch(() => null),
          client.getHmxPrice(),
          client.getValidators().catch(() => []),
        ]);
        if (s) setStats(s);
        if (p) setHmxPrice(p);
        setValidators(v);
      } else if (route.view === 'block') {
        setBlockDetail(await client.getBlockDetail(route.id));
      } else if (route.view === 'tx') {
        setTxDetail(await client.getTransactionDetail(route.hash));
      } else if (route.view === 'address') {
        setAddressDetail(await client.getAddressDetail(route.address));
      } else if (route.view === 'contracts') {
        setContracts(await client.getContracts().catch(() => []));
      } else if (route.view === 'validators') {
        setValidators(await client.getValidators().catch(() => []));
      }
    } catch (err) {
      setNodeError(err instanceof Error ? err.message : 'Node endpoint unreachable');
    } finally {
      setLoading(false);
    }
  }, [client, route]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const shouldRefreshPrice =
      (isRouteAllowed('overview', siteMode) && route.view === 'overview') ||
      (isRouteAllowed('dashboard', siteMode) && route.view === 'dashboard');
    if (!shouldRefreshPrice) return;
    let active = true;
    const refreshPrice = async () => {
      const next = await client.getHmxPrice();
      if (active && next) setHmxPrice(next);
    };
    void refreshPrice();
    const timer = window.setInterval(() => {
      void refreshPrice();
    }, 60_000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [client, route.view, siteMode]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (siteMode === 'portal') {
      document.title = `${TATA_CHAIN_CONFIG.chainName} — Mining, Wallet & Validators (${TATA_CHAIN_CONFIG.nativeCurrency.symbol} | Chain ID ${TATA_CHAIN_CONFIG.chainIdDecimal})`;
    } else {
      document.title = `${TATA_CHAIN_CONFIG.explorerName} — ${TATA_CHAIN_CONFIG.chainName} (${TATA_CHAIN_CONFIG.nativeCurrency.symbol} | Chain ID ${TATA_CHAIN_CONFIG.chainIdDecimal})`;
    }
  }, [siteMode]);

  const navigateTo = useCallback(
    (nextRoute: ActiveRoute) => {
      if (isRouteAllowed(nextRoute.view, siteMode)) {
        setRoute(nextRoute);
        return;
      }
      if (typeof window === 'undefined') return;
      const host = window.location.hostname.toLowerCase();
      const isLiveDomain = host === 'explorerhimex.duckdns.org' || host === 'himex.duckdns.org';
      const query = routeToQuery(nextRoute);
      if (isLiveDomain) {
        const target = EXPLORER_VIEWS.has(nextRoute.view)
          ? buildExplorerUrl(query)
          : buildPortalUrl(query);
        window.location.assign(target);
        return;
      }
      const nextUrl = new URL(window.location.href);
      nextUrl.search = new URLSearchParams({
        ...query,
        mode: EXPLORER_VIEWS.has(nextRoute.view) ? 'explorer' : 'portal',
      }).toString();
      window.location.assign(nextUrl.toString());
    },
    [siteMode],
  );

  const desktopNavItems = useMemo(() => {
    if (siteMode === 'explorer') {
      return [
        ['overview', 'Overview'],
        ['blocks', 'Blocks'],
        ['transactions', 'Transactions'],
      ] as const;
    }
    if (siteMode === 'portal') {
      return [
        ['dashboard', 'Dashboard'],
        ['mining', 'Mine HMX'],
        ['transfer', 'Send / Receive'],
        ['tokens', 'Tokens'],
        ['contracts', 'Contracts'],
        ['validators', 'Validators'],
        ['infrastructure', 'Infrastructure'],
      ] as const;
    }
    return [
      ['overview', 'Overview'],
      ['dashboard', 'Dashboard'],
      ['blocks', 'Blocks'],
      ['transactions', 'Transactions'],
      ['tokens', 'Tokens'],
      ['contracts', 'Contracts'],
      ['validators', 'Validators'],
      ['infrastructure', 'Infrastructure'],
    ] as const;
  }, [siteMode]);

  const drawerNavItems = useMemo(() => {
    const allItems = [
      ['overview', 'Overview', LayoutDashboard],
      ['dashboard', 'Dashboard', LayoutDashboard],
      ['mining', 'Mine HMX', Pickaxe],
      ['transfer', 'Send / Receive', ArrowLeftRight],
      ['tokens', 'Tokens / Coins', Coins],
      ['blocks', 'Blocks', Boxes],
      ['transactions', 'Transactions', ListOrdered],
      ['contracts', 'Contracts', FileCode2],
      ['validators', 'Validators', ShieldCheck],
      ['infrastructure', 'Community Infrastructure', Server],
    ] as const;
    return allItems.filter(([key]) => isRouteAllowed(key, siteMode));
  }, [siteMode]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    const q = searchQuery.trim();
    if (!q) return;

    if (/^\d+$/.test(q)) {
      navigateTo({ view: 'block', id: q });
    } else if (/^0x[0-9a-fA-F]{40}$/.test(q)) {
      navigateTo({ view: 'address', address: q.toLowerCase() });
    } else if (/^0x[0-9a-fA-F]{64}$/.test(q)) {
      navigateTo({ view: 'tx', hash: q.toLowerCase() });
    } else {
      setSearchError('Enter a valid block number, 0x address (42 chars), or transaction hash (66 chars).');
    }
  };

  const handleSaveEndpoints = (e: React.FormEvent) => {
    e.preventDefault();
    saveEndpoints(draftRpc, draftApi);
    setRpcUrl(draftRpc.trim());
    setApiUrl(draftApi.trim());
    setShowConfig(false);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          {/* Zone 1: Top-left 3-line menu button + Brand mark + wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              aria-label="Open navigation menu"
              className="inline-flex items-center justify-center w-9 h-9 rounded-md border border-slate-200 bg-white hover:bg-slate-100 text-slate-700 transition-colors shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>

            <button
              type="button"
              onClick={() => navigateTo(getDefaultRoute(siteMode))}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
            >
              <img
                src={TATA_CHAIN_CONFIG.logoUrl}
                alt={TATA_CHAIN_CONFIG.chainName}
                className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
              />
              <span>{brandLabel}</span>
            </button>
          </div>

          {/* Zone 2: Concise single-line nav links on desktop */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-slate-600">
            {desktopNavItems.map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => navigateTo({ view: key })}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  route.view === key
                    ? 'border-teal-700 text-slate-900'
                    : 'border-transparent hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => wallet.openModal()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Wallet className="w-3.5 h-3.5" />
              <span>{wallet.account ? shortHash(wallet.account, 6, 4) : 'Connect Wallet'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Top-Left Slide-Over Menu Drawer */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={() => setMenuOpen(false)}
          />
          <aside className="relative w-72 max-w-[85vw] bg-white h-full shadow-xl border-r border-slate-200 flex flex-col z-10">
            <div className="px-4 h-16 border-b border-slate-200 flex items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2.5 font-display text-base font-bold text-slate-900">
                <img
                  src={TATA_CHAIN_CONFIG.logoUrl}
                  alt={TATA_CHAIN_CONFIG.nativeCurrency.symbol}
                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                />
                <span>{brandLabel}</span>
              </div>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                aria-label="Close navigation menu"
                className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-6">
              {/* Primary Navigation & Tools */}
              <div className="space-y-1">
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  {siteMode === 'explorer' ? 'Block Explorer' : siteMode === 'portal' ? 'HIMEX Apps & Tools' : 'Explorer & Tools'}
                </div>
                {drawerNavItems.map(([key, label, Icon]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      navigateTo({ view: key });
                      setMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-md transition-colors text-left ${
                      route.view === key
                        ? 'bg-teal-50 text-teal-800 border border-teal-200'
                        : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className={`w-4 h-4 shrink-0 ${route.view === key ? 'text-teal-700' : 'text-slate-500'}`} />
                    <span>{label}</span>
                  </button>
                ))}
              </div>

              {siteMode === 'explorer' && (
                <div className="space-y-1 pt-4 border-t border-slate-200">
                  <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Ecosystem App
                  </div>
                  <a
                    href={TATA_CHAIN_CONFIG.infoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors"
                  >
                    <span>Mining, Wallet &amp; Validators</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>
              )}

              {siteMode === 'portal' && (
                <div className="space-y-1 pt-4 border-t border-slate-200">
                  <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Block Explorer
                  </div>
                  <a
                    href={TATA_CHAIN_CONFIG.explorerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full flex items-center justify-between gap-3 px-3 py-2.5 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors"
                  >
                    <span>Open Block Explorer</span>
                    <ExternalLink className="w-4 h-4 shrink-0" />
                  </a>
                </div>
              )}

              {/* Network & Actions */}
              <div className="space-y-2 pt-4 border-t border-slate-200">
                <div className="px-2 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Network &amp; Settings
                </div>

                <button
                  type="button"
                  onClick={() => {
                    void wallet.addOrSwitchTataChain();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md transition-colors text-left"
                >
                  <img
                    src={TATA_CHAIN_CONFIG.logoUrl}
                    alt={TATA_CHAIN_CONFIG.nativeCurrency.symbol}
                    className="w-4 h-4 rounded-full object-cover shrink-0"
                  />
                  <span>
                    {wallet.isTataNetwork && !wallet.isReadOnly ? 'Wallet: Chain 810161 Active' : 'Add HMX to Wallet'}
                  </span>
                </button>

                {isChainOwner && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowConfig((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors text-left"
                  >
                    <Settings2 className="w-4 h-4 text-slate-500 shrink-0" />
                    <span>Node RPC</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    void loadData();
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-200 rounded-md transition-colors text-left"
                >
                  <RefreshCw className="w-4 h-4 text-slate-500 shrink-0" />
                  <span>Refresh</span>
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Clean Search Bar Only (Explorer mode & full preview) */}
      {(siteMode !== 'portal' || wallet.error || (isChainOwner && showConfig)) && (
      <div className="bg-white border-b border-slate-200">
        {siteMode !== 'portal' && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center gap-2">
          <form onSubmit={handleSearch} className="flex-1 flex items-center gap-2 max-w-3xl">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Block Number, Tx Hash (0x...), or Address (0x...)"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm font-mono bg-slate-50 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
            >
              Lookup
            </button>
          </form>
        </div>
        )}

        {siteMode !== 'portal' && searchError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pb-3 text-xs text-red-700">{searchError}</div>
        )}
        {wallet.error && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2 text-xs text-red-700">{wallet.error}</div>
        )}

        {isChainOwner && showConfig && (
          <form
            onSubmit={handleSaveEndpoints}
            className="max-w-7xl mx-auto px-4 sm:px-6 py-4 border-t border-slate-200 bg-slate-50 grid grid-cols-1 md:grid-cols-5 gap-3 items-end"
          >
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">JSON-RPC Endpoint URL</label>
              <input
                type="url"
                required
                value={draftRpc}
                onChange={(e) => setDraftRpc(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Explorer API URL</label>
              <input
                type="url"
                required
                value={draftApi}
                onChange={(e) => setDraftApi(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex-1 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
              >
                Save Endpoints
              </button>
              <button
                type="button"
                onClick={() => {
                  const defaultRpc = TATA_CHAIN_CONFIG.rpcUrl;
                  const defaultApi = `${TATA_CHAIN_CONFIG.explorerUrl}/api/v1`;
                  setDraftRpc(defaultRpc);
                  setDraftApi(defaultApi);
                  saveEndpoints(defaultRpc, defaultApi);
                  setRpcUrl(defaultRpc);
                  setApiUrl(defaultApi);
                  setShowConfig(false);
                }}
                className="px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </form>
        )}
      </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {isRouteAllowed('overview', siteMode) && route.view === 'overview' && (
          <OverviewSection
            stats={stats}
            hmxPrice={hmxPrice}
            blocks={blocks}
            transactions={transactions}
            loading={loading}
            error={nodeError}
            onOpenConfig={() => (isChainOwner ? setShowConfig(true) : wallet.openModal())}
            onViewAllBlocks={() => navigateTo({ view: 'blocks' })}
            onViewAllTxs={() => navigateTo({ view: 'transactions' })}
            onSelectBlock={(id) => navigateTo({ view: 'block', id })}
            onSelectTx={(hash) => navigateTo({ view: 'tx', hash })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('blocks', siteMode) && route.view === 'blocks' && (
          <BlocksTableView
            blocks={blocks}
            loading={loading}
            onSelectBlock={(id) => navigateTo({ view: 'block', id })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('block', siteMode) && route.view === 'block' && blockDetail && (
          <BlockDetailView
            detail={blockDetail}
            onBack={() => navigateTo({ view: 'blocks' })}
            onSelectTx={(hash) => navigateTo({ view: 'tx', hash })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('transactions', siteMode) && route.view === 'transactions' && (
          <TransactionsTableView
            transactions={transactions}
            loading={loading}
            onSelectTx={(hash) => navigateTo({ view: 'tx', hash })}
            onSelectBlock={(num) => navigateTo({ view: 'block', id: num })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('tx', siteMode) && route.view === 'tx' && txDetail && (
          <TransactionDetailView
            detail={txDetail}
            onBack={() => navigateTo({ view: 'transactions' })}
            onSelectBlock={(id) => navigateTo({ view: 'block', id })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('address', siteMode) && route.view === 'address' && addressDetail && (
          <AddressDetailView
            client={client}
            detail={addressDetail}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            onOpenWalletModal={() => wallet.openModal()}
            onSelectTx={(hash) => navigateTo({ view: 'tx', hash })}
            onSelectBlock={(num) => navigateTo({ view: 'block', id: num })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
            onRefresh={() => void loadData()}
          />
        )}

        {isRouteAllowed('dashboard', siteMode) && route.view === 'dashboard' && (
          <BlockchainDashboardView
            client={client}
            stats={stats}
            hmxPrice={hmxPrice}
            validators={validators}
            loading={loading}
            apiUrl={apiUrl}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isTataNetwork={wallet.isTataNetwork}
            isReadOnly={wallet.isReadOnly}
            onRefresh={() => void loadData()}
            onAddOrSwitchChain={wallet.addOrSwitchTataChain}
            onNavigate={(view) => navigateTo({ view })}
          />
        )}

        {isRouteAllowed('contracts', siteMode) && route.view === 'contracts' && (
          <ContractsView
            client={client}
            contracts={contracts}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            onOpenWalletModal={() => wallet.openModal()}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
            onVerified={() => void loadData()}
          />
        )}

        {isRouteAllowed('validators', siteMode) && route.view === 'validators' && (
          <ValidatorsView
            validators={validators}
            apiUrl={apiUrl}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onRefreshWallet={() => wallet.refreshWalletInfo()}
          />
        )}

        {isRouteAllowed('transfer', siteMode) && route.view === 'transfer' && (
          <TokenTransferView
            client={client}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            balanceTata={wallet.balanceTata}
            initialRecipient={route.recipient}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onRefreshWallet={() => wallet.refreshWalletInfo()}
            onSelectTx={(hash) => navigateTo({ view: 'tx', hash })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('mining', siteMode) && route.view === 'mining' && (
          <MiningView
            apiUrl={apiUrl}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            balanceTata={wallet.balanceTata}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onRefreshWallet={() => wallet.refreshWalletInfo()}
            onSelectTx={(hash) => navigateTo({ view: 'tx', hash })}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('tokens', siteMode) && route.view === 'tokens' && (
          <TokensView
            apiUrl={apiUrl}
            rpcUrl={rpcUrl}
            walletAccount={wallet.account}
            onOpenWalletModal={() => wallet.openModal()}
            onSelectAddress={(addr) => navigateTo({ view: 'address', address: addr })}
          />
        )}

        {isRouteAllowed('infrastructure', siteMode) && route.view === 'infrastructure' && (
          <CommunityInfrastructureView
            client={client}
            walletAccount={wallet.account}
            activeProvider={wallet.activeProvider}
            isReadOnly={wallet.isReadOnly}
            isTataNetwork={wallet.isTataNetwork}
            isChainOwner={isChainOwner}
            onOpenWalletModal={() => wallet.openModal()}
            onSwitchToTataChain={wallet.addOrSwitchTataChain}
            onNavigate={(view) => navigateTo({ view })}
          />
        )}

        {((route.view === 'block' && !blockDetail) ||
          (route.view === 'tx' && !txDetail) ||
          (route.view === 'address' && !addressDetail)) &&
          !loading &&
          nodeError && (
            <div className="bg-white border border-slate-200 rounded-lg p-6 text-sm text-red-700">
              {nodeError}
            </div>
          )}
      </main>

      {/* Clean Minimal Footer */}
      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <div className="inline-flex items-center gap-2">
            <img
              src={TATA_CHAIN_CONFIG.logoUrl}
              alt={TATA_CHAIN_CONFIG.chainName}
              className="w-5 h-5 rounded-full object-cover border border-slate-200 shrink-0"
            />
            <span>
              {TATA_CHAIN_CONFIG.chainName} · Chain ID {TATA_CHAIN_CONFIG.chainIdDecimal} · Symbol {TATA_CHAIN_CONFIG.nativeCurrency.symbol}
            </span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-mono">
            <a
              href={TATA_CHAIN_CONFIG.explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 hover:underline"
            >
              Explorer: explorerhimex.duckdns.org
            </a>
            <span aria-hidden="true">·</span>
            <a
              href={TATA_CHAIN_CONFIG.infoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-teal-700 hover:underline"
            >
              Info: himex.duckdns.org
            </a>
            <span aria-hidden="true">·</span>
            <span>RPC: rpchimex.duckdns.org/rpc</span>
            <span aria-hidden="true">·</span>
            <span>Supply: {TATA_CHAIN_CONFIG.totalSupply} HMX</span>
          </div>
        </div>
      </footer>
      <ConnectWalletModal
        isOpen={wallet.isModalOpen}
        onClose={wallet.closeModal}
        account={wallet.account}
        chainId={wallet.chainId}
        balanceTata={wallet.balanceTata}
        connectedWalletName={wallet.connectedWalletName}
        isReadOnly={wallet.isReadOnly}
        isTataNetwork={wallet.isTataNetwork}
        connecting={wallet.connecting}
        error={wallet.error}
        detectedProviders={wallet.detectedProviders}
        wcProjectId={wallet.wcProjectId}
        wcPairingUri={wallet.wcPairingUri}
        onRefreshProviders={wallet.refreshInjectedProviders}
        onConnectWithProvider={wallet.connectWithProvider}
        onConnectWalletConnect={wallet.connectWalletConnect}
        onAddOrSwitchChain={wallet.addOrSwitchTataChain}
        onDisconnect={wallet.disconnect}
        onViewAddress={(addr) => navigateTo({ view: 'address', address: addr })}
        onOpenTransfer={() => navigateTo({ view: 'transfer' })}
        onUpdateWcProjectId={wallet.updateWcProjectId}
      />
    </div>
  );
}
