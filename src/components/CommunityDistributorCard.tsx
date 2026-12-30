import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  JsonRpcProvider,
  formatEther,
  isAddress,
} from 'ethers';
import {
  Check,
  Clock,
  Coins,
  Copy,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Wallet,
} from 'lucide-react';
import {
  TATA_CHAIN_CONFIG,
  getSavedCommunityDistributorAddress,
  getSavedEndpoints,
  saveCommunityDistributorAddress,
} from '../config/chain';
import {
  HIMEX_COMMUNITY_DISTRIBUTOR_ABI,
} from '../contracts/himexCommunityDistributorArtifact';
import {
  HIMEX_COMMUNITY_DISTRIBUTOR_V2_ABI,
  HIMEX_COMMUNITY_DISTRIBUTOR_V2_BYTECODE,
} from '../contracts/himexCommunityDistributorV2Artifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

interface OnChainNode {
  id: number;
  operator: string;
  role: number;
  label: string;
  endpoint: string;
  scoreBps: number;
  active: boolean;
  totalEarnedWei: bigint;
}

interface SummaryState {
  balanceWei: bigint;
  unallocatedWei: bigint;
  claimableTotalWei: bigint;
  fundedTotalWei: bigint;
  distributedTotalWei: bigint;
  claimedTotalWei: bigint;
  totalNodes: number;
  activeScoredNodes: number;
  totalActiveScoreBps: number;
  rounds: number;
}

const ROLE_LABELS = ['Public RPC', 'Explorer', 'Full Node', 'Backup / Archive'] as const;

function fmtHmx(wei: bigint, maxDecimals = 2): string {
  const n = Number(formatEther(wei));
  if (!Number.isFinite(n)) return formatEther(wei);
  return n.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

export function CommunityDistributorCard({
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  onOpenWalletModal,
  onSwitchToTataChain,
}: {
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void> | void;
}) {
  const [contractAddr, setContractAddr] = useState<string>(() => getSavedCommunityDistributorAddress());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);

  const [contractOwner, setContractOwner] = useState<string | null>(null);
  const [contractScorer, setContractScorer] = useState<string | null>(null);
  const [summary, setSummary] = useState<SummaryState | null>(null);
  const [nodes, setNodes] = useState<OnChainNode[]>([]);
  const [myClaimableWei, setMyClaimableWei] = useState<bigint>(0n);

  const [regRole, setRegRole] = useState<number>(0);
  const [regLabel, setRegLabel] = useState<string>('');
  const [regEndpoint, setRegEndpoint] = useState<string>('');
  const [scoreInputs, setScoreInputs] = useState<Record<number, string>>({});

  const isScorerOrOwner =
    Boolean(walletAccount) &&
    ((contractOwner && walletAccount!.toLowerCase() === contractOwner.toLowerCase()) ||
      (contractScorer && walletAccount!.toLowerCase() === contractScorer.toLowerCase()));

  const loadState = useCallback(
    async (addrOverride?: string) => {
      const target = (addrOverride ?? contractAddr).trim();
      if (!isAddress(target)) {
        setContractOwner(null);
        setContractScorer(null);
        setSummary(null);
        setNodes([]);
        setMyClaimableWei(0n);
        return;
      }
      setLoading(true);
      try {
        const { rpcUrl } = getSavedEndpoints();
        const provider = new JsonRpcProvider(rpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, { staticNetwork: true });
        const code = await provider.getCode(target);
        if (!code || code === '0x') {
          setContractOwner(null);
          setSummary(null);
          setNodes([]);
          setMsg({ kind: 'info', text: 'No HimexCommunityRewardDistributor contract found at this address.' });
          return;
        }

        const c = new Contract(target, HIMEX_COMMUNITY_DISTRIBUTOR_ABI, provider);
        const [ownerAddr, scorerAddr, sum, rawNodes] = await Promise.all([
          c.owner() as Promise<string>,
          c.scorer() as Promise<string>,
          c.getSummary(),
          c.getAllNodes(),
        ]);

        setContractOwner(ownerAddr);
        setContractScorer(scorerAddr);
        setSummary({
          balanceWei: BigInt(sum[0]),
          unallocatedWei: BigInt(sum[1]),
          claimableTotalWei: BigInt(sum[2]),
          fundedTotalWei: BigInt(sum[3]),
          distributedTotalWei: BigInt(sum[4]),
          claimedTotalWei: BigInt(sum[5]),
          totalNodes: Number(sum[6]),
          activeScoredNodes: Number(sum[7]),
          totalActiveScoreBps: Number(sum[8]),
          rounds: Number(sum[9]),
        });

        const parsedNodes: OnChainNode[] = (rawNodes as Array<Record<number | string, unknown>>).map((n) => ({
          id: Number(n[0]),
          operator: String(n[1]),
          role: Number(n[2]),
          label: String(n[3]),
          endpoint: String(n[4]),
          scoreBps: Number(n[5]),
          active: Boolean(n[6]),
          totalEarnedWei: BigInt(String(n[7])),
        }));
        setNodes(parsedNodes);
        setScoreInputs((prev) => {
          const next = { ...prev };
          for (const node of parsedNodes) {
            if (next[node.id] === undefined) {
              next[node.id] = (node.scoreBps / 100).toFixed(0);
            }
          }
          return next;
        });

        if (walletAccount && isAddress(walletAccount)) {
          const claimable = await c.claimableWei(walletAccount);
          setMyClaimableWei(BigInt(claimable));
        } else {
          setMyClaimableWei(0n);
        }
      } catch (err) {
        setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Failed to load distributor state.' });
      } finally {
        setLoading(false);
      }
    },
    [contractAddr, walletAccount]
  );

  useEffect(() => {
    if (isAddress(contractAddr)) {
      void loadState(contractAddr);
    }
  }, [contractAddr, walletAccount, loadState]);

  const ensureSigner = async () => {
    if (!walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      return null;
    }
    if (!isTataNetwork) {
      await onSwitchToTataChain();
    }
    const browserProvider = new BrowserProvider(activeProvider);
    return browserProvider.getSigner();
  };

  const handleDeploy = async () => {
    setMsg(null);
    const signer = await ensureSigner();
    if (!signer || !walletAccount) return;
    setBusy(true);
    try {
      const factory = new ContractFactory(
        HIMEX_COMMUNITY_DISTRIBUTOR_V2_ABI,
        HIMEX_COMMUNITY_DISTRIBUTOR_V2_BYTECODE,
        signer
      );
      const deployed = await factory.deploy(walletAccount, walletAccount);
      setMsg({ kind: 'info', text: 'Deploying HimexCommunityRewardDistributorV2 (24h auto-payout)... confirming on-chain.' });
      await deployed.waitForDeployment();
      const addr = await deployed.getAddress();
      saveCommunityDistributorAddress(addr);
      setContractAddr(addr);
      setMsg({
        kind: 'ok',
        text: `Deployed V2 Auto-Payout Distributor at ${addr}! Schedule Pool 2 target change via Vault 0x0000...8101 (7-day timelock) to activate automatic 24h push payouts to every operator wallet.`,
      });
      await loadState(addr);
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Deployment failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    if (!isAddress(contractAddr)) {
      setMsg({ kind: 'err', text: 'Deploy or enter a valid distributor contract address first.' });
      return;
    }
    const label = regLabel.trim();
    const endpoint = regEndpoint.trim().replace(/\/+$/, '');
    if (!label || !endpoint) {
      setMsg({ kind: 'err', text: 'Enter both server label and public https:// endpoint URL.' });
      return;
    }
    try {
      const u = new URL(endpoint);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') {
        setMsg({ kind: 'err', text: 'Endpoint must start with https:// or http://.' });
        return;
      }
    } catch {
      setMsg({ kind: 'err', text: 'Enter a valid endpoint URL.' });
      return;
    }
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_COMMUNITY_DISTRIBUTOR_ABI, signer);
      const tx = await c.registerNode(regRole, label, endpoint);
      setMsg({ kind: 'info', text: `Submitting registration (${tx.hash.slice(0, 12)}...)` });
      await tx.wait();
      setRegLabel('');
      setRegEndpoint('');
      setMsg({ kind: 'ok', text: 'Server registered on-chain! Equal rules apply to all operators.' });
      await loadState();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Registration failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleQuickRegisterLiveRoles = async () => {
    setMsg(null);
    if (!isAddress(contractAddr)) {
      setMsg({ kind: 'err', text: 'Deploy or load HimexCommunityRewardDistributor first.' });
      return;
    }
    const signer = await ensureSigner();
    if (!signer) return;
    const presets: Array<{ role: number; label: string; endpoint: string }> = [
      { role: 0, label: 'HIMEX Public RPC', endpoint: 'https://rpchimex.duckdns.org/rpc' },
      { role: 1, label: 'HIMEX Explorer & API', endpoint: 'https://explorerhimex.duckdns.org' },
      { role: 2, label: 'HIMEX Full Node', endpoint: 'https://rpchimex.duckdns.org/rpc#full-node' },
    ];
    const existingEps = new Set(nodes.map((n) => n.endpoint.toLowerCase()));
    const toAdd = presets.filter((p) => !existingEps.has(p.endpoint.toLowerCase()));
    if (toAdd.length === 0) {
      setMsg({ kind: 'info', text: 'All 3 live services (RPC, Explorer, Full Node) are already registered.' });
      return;
    }
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_COMMUNITY_DISTRIBUTOR_ABI, signer);
      for (const item of toAdd) {
        setMsg({ kind: 'info', text: `Registering ${item.label}...` });
        const tx = await c.registerNode(item.role, item.label, item.endpoint);
        await tx.wait();
      }
      setMsg({
        kind: 'ok',
        text: `Registered ${toAdd.length} live service(s)! Once scored (0–100), rewards are automatically distributed every 24 hours. (Backup/Archive is left off until a --gcmode=archive node is live.)`,
      });
      await loadState();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Quick registration failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleUpdateScore = async (nodeId: number) => {
    setMsg(null);
    const raw = (scoreInputs[nodeId] ?? '').trim();
    const pct = Number(raw);
    if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
      setMsg({ kind: 'err', text: 'Score must be between 0 and 100 (same cap for every operator).' });
      return;
    }
    const scoreBps = Math.round(pct * 100);
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_COMMUNITY_DISTRIBUTOR_ABI, signer);
      const tx = await c.updateNodeScore(nodeId, scoreBps);
      await tx.wait();
      setMsg({ kind: 'ok', text: `Node #${nodeId} score updated to ${(scoreBps / 100).toFixed(2)} / 100.` });
      await loadState();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Score update failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleDistribute = async () => {
    setMsg(null);
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_COMMUNITY_DISTRIBUTOR_ABI, signer);
      const tx = await c.distributeAvailable();
      setMsg({ kind: 'info', text: `Distributing unallocated HMX (${tx.hash.slice(0, 12)}...)` });
      await tx.wait();
      setMsg({ kind: 'ok', text: 'Rewards distributed proportionally to all active scored nodes!' });
      await loadState();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Distribution failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleClaim = async () => {
    setMsg(null);
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_COMMUNITY_DISTRIBUTOR_ABI, signer);
      const tx = await c.claim();
      setMsg({ kind: 'info', text: `Claiming rewards (${tx.hash.slice(0, 12)}...)` });
      await tx.wait();
      setMsg({ kind: 'ok', text: 'Claimed your earned HMX rewards!' });
      await loadState();
    } catch (err) {
      setMsg({ kind: 'err', text: err instanceof Error ? err.message : 'Claim failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = () => {
    if (!contractAddr) return;
    void navigator.clipboard?.writeText(contractAddr);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            On-Chain 3B Community Reward Distributor (Pool 2 Target)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Receives the 3B HMX Community Pool from Genesis Vault 0x0000...8101. All 4 roles (RPC, Explorer, Full Node, Backup/Archive) are open equally to the owner and every normal operator — zero owner drain backdoor.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDeploy}
          disabled={busy}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
        >
          <Rocket className="w-3.5 h-3.5" />
          <span>{busy ? 'Working...' : 'Deploy V2 Distributor'}</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={contractAddr}
          onChange={(e) => {
            const val = e.target.value.trim();
            setContractAddr(val);
            if (isAddress(val)) saveCommunityDistributorAddress(val);
          }}
          placeholder="Deploy above or paste HimexCommunityRewardDistributor 0x..."
          className="flex-1 min-w-[220px] px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
        />
        <button
          type="button"
          onClick={() => void loadState()}
          disabled={loading}
          className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-md whitespace-nowrap"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Load</span>
        </button>
        {isAddress(contractAddr) && (
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Copied' : 'Copy Address'}</span>
          </button>
        )}
      </div>

      {msg && (
        <div
          className={`px-3.5 py-2.5 rounded-md border text-xs break-words ${
            msg.kind === 'ok'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : msg.kind === 'err'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {msg.text}
        </div>
      )}

      {summary && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Contract Balance</div>
              <div className="mt-1 text-sm font-mono font-semibold text-slate-900">
                {fmtHmx(summary.balanceWei)} HMX
              </div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Ready to Distribute</div>
              <div className="mt-1 text-sm font-mono font-semibold text-teal-700">
                {fmtHmx(summary.unallocatedWei)} HMX
              </div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Active Scored Nodes</div>
              <div className="mt-1 text-sm font-mono font-semibold text-slate-900">
                {summary.activeScoredNodes} / {summary.totalNodes}
              </div>
            </div>
            <div className="p-3 rounded-md bg-slate-50 border border-slate-200">
              <div className="text-slate-500">Your Claimable HMX</div>
              <div className="mt-1 text-sm font-mono font-semibold text-emerald-700">
                {fmtHmx(myClaimableWei)} HMX
              </div>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={busy || summary.unallocatedWei === 0n || summary.activeScoredNodes === 0}
                onClick={() => void handleDistribute()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Distribute Available Rewards</span>
              </button>
              <button
                type="button"
                disabled={busy || myClaimableWei === 0n}
                onClick={() => void handleClaim()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>Claim My HMX</span>
              </button>
              {isScorerOrOwner && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleQuickRegisterLiveRoles()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Live RPC, Explorer &amp; Node</span>
                </button>
              )}
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-800">
              <Clock className="w-3.5 h-3.5 shrink-0" />
              <span>Open to all users anytime, plus automated payout runs every 24 hours.</span>
            </div>
          </div>

          {/* On-Chain Registration Form */}
          <form onSubmit={handleRegister} className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-3 border-t border-slate-200">
            <select
              value={regRole}
              onChange={(e) => setRegRole(Number(e.target.value))}
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            >
              {ROLE_LABELS.map((label, idx) => (
                <option key={label} value={idx}>
                  {label}
                </option>
              ))}
            </select>
            <input
              type="text"
              value={regLabel}
              onChange={(e) => setRegLabel(e.target.value)}
              maxLength={80}
              placeholder="Server name (e.g. Official RPC #1)"
              className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            <input
              type="url"
              value={regEndpoint}
              onChange={(e) => setRegEndpoint(e.target.value)}
              maxLength={240}
              placeholder="https://rpchimex.duckdns.org/rpc"
              className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-teal-700"
            />
            <button
              type="submit"
              disabled={busy}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
            >
              {walletAccount ? <Plus className="w-3.5 h-3.5" /> : <Wallet className="w-3.5 h-3.5" />}
              <span>{walletAccount ? 'Register On-Chain' : 'Connect Wallet'}</span>
            </button>
          </form>

          {/* Registered Nodes Table */}
          {nodes.length > 0 && (
            <div className="overflow-x-auto border border-slate-200 rounded-md">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                  <tr>
                    <th className="px-3 py-2 font-medium">#</th>
                    <th className="px-3 py-2 font-medium">Server / Role</th>
                    <th className="px-3 py-2 font-medium">Operator</th>
                    <th className="px-3 py-2 font-medium">Score (0–100)</th>
                    <th className="px-3 py-2 font-medium text-right">Total Earned</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {nodes.map((n) => (
                    <tr key={n.id}>
                      <td className="px-3 py-2 font-mono text-slate-500">{n.id}</td>
                      <td className="px-3 py-2">
                        <div className="font-medium text-slate-900">{n.label}</div>
                        <div className="text-[11px] text-slate-500 font-mono truncate max-w-[220px]">
                          {ROLE_LABELS[n.role] ?? 'Node'} · {n.endpoint}
                        </div>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-700">
                        {shortHash(n.operator, 6, 4)}
                        {n.operator.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase() && (
                          <span className="ml-1 text-[10px] text-slate-500">(Owner)</span>
                        )}
                      </td>
                      <td className="px-3 py-2">
                        {isScorerOrOwner ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="number"
                              min="0"
                              max="100"
                              step="1"
                              value={scoreInputs[n.id] ?? String(Math.round(n.scoreBps / 100))}
                              onChange={(e) =>
                                setScoreInputs((prev) => ({ ...prev, [n.id]: e.target.value }))
                              }
                              className="w-16 px-2 py-1 text-[11px] font-mono bg-white border border-slate-300 rounded"
                            />
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void handleUpdateScore(n.id)}
                              className="px-2 py-1 text-[11px] font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded"
                            >
                              Set
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-slate-800">{(n.scoreBps / 100).toFixed(2)}</span>
                        )}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700">
                        {fmtHmx(n.totalEarnedWei)} HMX
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}
