import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  JsonRpcProvider,
  formatEther,
  isAddress,
  keccak256,
} from 'ethers';
import {
  Check,
  Clock,
  Coins,
  Copy,
  RefreshCw,
  Send,
  Users,
  Wallet,
} from 'lucide-react';
import {
  TATA_CHAIN_CONFIG,
  getSavedEndpoints,
  getSavedValidatorPoolDistributorAddress,
  saveValidatorPoolDistributorAddress,
} from '../config/chain';
import { HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ABI } from '../contracts/himexValidatorPoolDistributorArtifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

interface ValidatorPoolEntry {
  id: number;
  validatorIndex: number;
  payoutWallet: string;
  pubkeyHash: string;
  label: string;
  weightBps: number;
  active: boolean;
  totalEarnedWei: bigint;
}

interface PoolSummaryState {
  balanceWei: bigint;
  unallocatedWei: bigint;
  claimableTotalWei: bigint;
  fundedTotalWei: bigint;
  distributedTotalWei: bigint;
  claimedTotalWei: bigint;
  totalValidators: number;
  activeWeightedValidators: number;
  totalActiveWeightBps: number;
  rounds: number;
}

const GENESIS_VALIDATORS = [
  {
    index: 0,
    pubkey:
      '0xa51bfe38d58aa26390e5c74fc9feb910436009cefe856ec1308aff33b6ac96dd06d07b6fa82ef03805a77bb1c7e013cc',
    wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556',
  },
  {
    index: 1,
    pubkey:
      '0xb89e6f5ffb1bb5d8495a2fa508d5e4e6586432c327200539a7729e8814aa78718307454bf58f51fd50bea663ee25a583',
    wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556',
  },
  {
    index: 2,
    pubkey:
      '0x9409538fedfd90b22719144de5187f45d7e37be7af00d599cc5c337c7d7c5d416cc2d2fb45d00e7bfca610dd7e2c778a',
    wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556',
  },
  {
    index: 3,
    pubkey:
      '0xb0c7492f8a5f19b8b297881852d0ab1130720bf78849186922bd0cae26e204785153c53378ac09ab394e66620f6c941e',
    wallet: '0x3f48248FFE235a5205d1D781fB6c852c71fc1556',
  },
];

function fmtHmx(wei: bigint, maxDecimals = 2): string {
  const n = Number(formatEther(wei));
  if (!Number.isFinite(n)) return formatEther(wei);
  return n.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

export function ValidatorPoolDistributorCard({
  rpcUrl,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  onOpenWalletModal,
  onSwitchToTataChain,
  onRefreshWallet,
}: {
  rpcUrl?: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void> | void;
  onRefreshWallet?: () => Promise<void> | void;
}) {
  const [contractAddr, setContractAddr] = useState<string>(() =>
    getSavedValidatorPoolDistributorAddress()
  );
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [msg, setMsg] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);

  const [contractOwner, setContractOwner] = useState<string | null>(null);
  const [contractManager, setContractManager] = useState<string | null>(null);
  const [summary, setSummary] = useState<PoolSummaryState | null>(null);
  const [entries, setEntries] = useState<ValidatorPoolEntry[]>([]);
  const [myClaimableWei, setMyClaimableWei] = useState<bigint>(0n);

  const isManagerOrOwner =
    Boolean(walletAccount) &&
    ((contractOwner && walletAccount!.toLowerCase() === contractOwner.toLowerCase()) ||
      (contractManager && walletAccount!.toLowerCase() === contractManager.toLowerCase()));

  const loadState = useCallback(
    async (addrOverride?: string) => {
      const target = (addrOverride ?? contractAddr).trim();
      if (!isAddress(target)) {
        setContractOwner(null);
        setContractManager(null);
        setSummary(null);
        setEntries([]);
        setMyClaimableWei(0n);
        return;
      }
      setLoading(true);
      try {
        const effectiveRpc = rpcUrl || getSavedEndpoints().rpcUrl;
        const provider = new JsonRpcProvider(effectiveRpc, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
          batchMaxCount: 5,
        });
        const code = await provider.getCode(target);
        if (!code || code === '0x') {
          setContractOwner(null);
          setContractManager(null);
          setSummary(null);
          setEntries([]);
          setMyClaimableWei(0n);
          setMsg({
            kind: 'info',
            text: 'No HimexValidatorPoolDistributor contract found at this address.',
          });
          return;
        }

        const c = new Contract(target, HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ABI, provider);
        const [ownerAddr, managerAddr, sum, rawList] = await Promise.all([
          c.owner() as Promise<string>,
          c.manager() as Promise<string>,
          c.getSummary(),
          c.getAllValidators(),
        ]);

        setContractOwner(ownerAddr);
        setContractManager(managerAddr);
        setSummary({
          balanceWei: BigInt(sum[0]),
          unallocatedWei: BigInt(sum[1]),
          claimableTotalWei: BigInt(sum[2]),
          fundedTotalWei: BigInt(sum[3]),
          distributedTotalWei: BigInt(sum[4]),
          claimedTotalWei: BigInt(sum[5]),
          totalValidators: Number(sum[6]),
          activeWeightedValidators: Number(sum[7]),
          totalActiveWeightBps: Number(sum[8]),
          rounds: Number(sum[9]),
        });

        const parsed: ValidatorPoolEntry[] = (
          rawList as Array<Record<number | string, unknown>>
        ).map((v) => ({
          id: Number(v[0]),
          validatorIndex: Number(v[1]),
          payoutWallet: String(v[2]),
          pubkeyHash: String(v[3]),
          label: String(v[4]),
          weightBps: Number(v[5]),
          active: Boolean(v[6]),
          totalEarnedWei: BigInt(String(v[7])),
        }));
        setEntries(parsed);

        if (walletAccount && isAddress(walletAccount)) {
          const claimable = await c.claimableWei(walletAccount);
          setMyClaimableWei(BigInt(claimable));
        } else {
          setMyClaimableWei(0n);
        }
      } catch (err) {
        setMsg({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Failed to load validator pool distributor.',
        });
      } finally {
        setLoading(false);
      }
    },
    [contractAddr, rpcUrl, walletAccount]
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

  const handleDistribute = async () => {
    setMsg(null);
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ABI, signer);
      const tx = await c.distributeAvailable();
      setMsg({
        kind: 'info',
        text: `Distributing Pool 0 rewards equally across active validators (${tx.hash.slice(0, 12)}...)`,
      });
      await tx.wait();
      setMsg({
        kind: 'ok',
        text: 'Pool 0 rewards distributed equally to all active validators! Now click Payout All Validators or Claim My HMX.',
      });
      await loadState();
      if (onRefreshWallet) await onRefreshWallet();
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Distribution failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handlePayoutAll = async () => {
    setMsg(null);
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ABI, signer);
      const tx = await c.payoutAll();
      setMsg({
        kind: 'info',
        text: `Sending payouts to all validator wallets (${tx.hash.slice(0, 12)}...)`,
      });
      await tx.wait();
      setMsg({
        kind: 'ok',
        text: 'All pending validator rewards pushed to their payout wallets!',
      });
      await loadState();
      if (onRefreshWallet) await onRefreshWallet();
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Payout all failed.',
      });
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
      const c = new Contract(contractAddr, HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ABI, signer);
      const tx = await c.claim();
      setMsg({
        kind: 'info',
        text: `Claiming your validator rewards (${tx.hash.slice(0, 12)}...)`,
      });
      await tx.wait();
      setMsg({
        kind: 'ok',
        text: 'Claimed your HMX validator rewards to your connected wallet!',
      });
      await loadState();
      if (onRefreshWallet) await onRefreshWallet();
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Claim failed.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterGenesis = async () => {
    setMsg(null);
    const signer = await ensureSigner();
    if (!signer) return;
    setBusy(true);
    try {
      const c = new Contract(contractAddr, HIMEX_VALIDATOR_POOL_DISTRIBUTOR_ABI, signer);
      const used = new Set(entries.map((e) => e.pubkeyHash.toLowerCase()));
      const toAdd = GENESIS_VALIDATORS.filter(
        (v) => !used.has(keccak256(v.pubkey).toLowerCase())
      );
      if (toAdd.length === 0) {
        setMsg({ kind: 'info', text: 'All 4 genesis validators are already registered.' });
        return;
      }
      const indices = toAdd.map((v) => v.index);
      const wallets = toAdd.map((v) => v.wallet);
      const hashes = toAdd.map((v) => keccak256(v.pubkey));
      const labels = toAdd.map((v) => `Genesis Validator #${v.index}`);
      const weights = toAdd.map(() => 10_000);

      let gasLimit = BigInt(Math.max(1_500_000, toAdd.length * 360_000));
      try {
        const est = await c.batchAddValidators.estimateGas(
          indices,
          wallets,
          hashes,
          labels,
          weights
        );
        const buffered = (est * 130n) / 100n;
        if (buffered > gasLimit) gasLimit = buffered;
      } catch {
        // Keep calculated generous fallback above
      }

      const tx = await c.batchAddValidators(indices, wallets, hashes, labels, weights, {
        gasLimit,
      });
      setMsg({
        kind: 'info',
        text: `Registering ${toAdd.length} genesis validator(s) (${tx.hash.slice(0, 12)}...)`,
      });
      await tx.wait();
      setMsg({
        kind: 'ok',
        text: `Registered ${toAdd.length} genesis validator(s) with equal weight (10,000 bps each)!`,
      });
      await loadState();
    } catch (err) {
      setMsg({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Validator registration failed.',
      });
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
            Validator Pool 0 Reward Distributor (4B HMX · Equal Split &amp; Manual Claim)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Splits Pool 0 emissions (50.7370 HMX / 12s block · 365,306.51 HMX/day in Era #0) equally across all active validators. Owner and every user/validator can manually distribute, push payouts, or claim anytime — zero owner drain backdoor.
          </p>
        </div>
        {!walletAccount && (
          <button
            type="button"
            onClick={onOpenWalletModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Connect Wallet</span>
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={contractAddr}
          onChange={(e) => {
            const val = e.target.value.trim();
            setContractAddr(val);
            if (isAddress(val)) saveValidatorPoolDistributorAddress(val);
          }}
          placeholder="HimexValidatorPoolDistributor 0x..."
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
              <div className="text-slate-500">Active Validators</div>
              <div className="mt-1 text-sm font-mono font-semibold text-slate-900">
                {summary.activeWeightedValidators} / {summary.totalValidators}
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
                disabled={busy || summary.unallocatedWei === 0n || summary.activeWeightedValidators === 0}
                onClick={() => void handleDistribute()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Distribute Available Rewards</span>
              </button>
              <button
                type="button"
                disabled={busy || summary.claimableTotalWei === 0n}
                onClick={() => void handlePayoutAll()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Users className="w-3.5 h-3.5" />
                <span>Payout All Validators</span>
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
              {isManagerOrOwner && summary.totalValidators < GENESIS_VALIDATORS.length && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRegisterGenesis()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 disabled:opacity-50 rounded-md whitespace-nowrap"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>Register Genesis Validators (#0–#3)</span>
                </button>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="inline-flex items-center gap-1.5 font-medium text-emerald-800">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Open to owner &amp; all users anytime, plus automated payout runs every 24 hours.</span>
              </div>
              <div className="font-mono text-slate-500">
                Distributed: {fmtHmx(summary.distributedTotalWei)} HMX · Claimed: {fmtHmx(summary.claimedTotalWei)} HMX · Rounds: {summary.rounds}
              </div>
            </div>
          </div>

          {entries.length > 0 && (
            <>
              {/* Mobile stacked cards */}
              <div className="md:hidden divide-y divide-slate-200 border border-slate-200 rounded-md">
                {entries.map((v) => (
                  <div key={v.id} className="p-3 space-y-1 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-900">
                        #{v.validatorIndex} · {v.label}
                      </span>
                      <span className="font-mono text-[11px] text-slate-600">
                        {(v.weightBps / 100).toFixed(0)}% wt
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-slate-600">
                      <span>
                        {shortHash(v.payoutWallet, 6, 4)}
                        {v.payoutWallet.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase() && ' (Owner)'}
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {fmtHmx(v.totalEarnedWei)} HMX
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop table */}
              <div className="hidden md:block overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                    <tr>
                      <th className="px-3 py-2 font-medium">#</th>
                      <th className="px-3 py-2 font-medium">Validator</th>
                      <th className="px-3 py-2 font-medium">Payout Wallet</th>
                      <th className="px-3 py-2 font-medium">Weight</th>
                      <th className="px-3 py-2 font-medium">Status</th>
                      <th className="px-3 py-2 font-medium text-right">Total Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {entries.map((v) => (
                      <tr key={v.id}>
                        <td className="px-3 py-2 font-mono text-slate-500">{v.validatorIndex}</td>
                        <td className="px-3 py-2 font-medium text-slate-900">{v.label}</td>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {shortHash(v.payoutWallet, 8, 6)}
                          {v.payoutWallet.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase() && (
                            <span className="ml-1 text-[10px] text-slate-500">(Owner)</span>
                          )}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-700">
                          {(v.weightBps / 100).toFixed(0)}%
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {v.active ? 'Active' : 'Paused'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700">
                          {fmtHmx(v.totalEarnedWei)} HMX
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </>
      )}
    </section>
  );
}
