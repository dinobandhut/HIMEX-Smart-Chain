import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  InterfaceAbi,
  JsonRpcProvider,
  ZeroAddress,
  formatEther,
  isAddress,
  parseEther,
} from 'ethers';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Lock,
  Network,
  RefreshCw,
  Rocket,
  Send,
  Share2,
  Unlock,
  Users,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_DELEGATION_ADDRESS,
  DEFAULT_MINER_ADDRESS,
  EMISSION_300Y_CONFIG,
  TATA_CHAIN_CONFIG,
  getSavedCommunityDistributorAddress,
  getSavedEmissionVault300YAddress,
  saveEmissionVault300YAddress,
} from '../config/chain';
import {
  HIMEX_EMISSION_VAULT_300Y_ABI,
} from '../contracts/himexEmissionVault300YArtifact';
import {
  HIMEX_EMISSION_VAULT_300Y_3POOL_ABI,
  HIMEX_EMISSION_VAULT_300Y_3POOL_BYTECODE,
} from '../contracts/himexEmissionVault300Y3PoolArtifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { shortHash } from './Formatters';

interface PoolSnapshot {
  target: string;
  fundedWei: bigint;
  releasedWei: bigint;
  vestedWei: bigint;
  releasableWei: bigint;
  remainingLockedWei: bigint;
  remainingCapWei: bigint;
  startTime: number;
  unlockEndTime: number;
  era: number;
  currentEraBlockRewardWei: bigint;
  nextHalvingTime: number;
}

const POOL_VALIDATOR = 0;
const POOL_MINING = 1;
const POOL_COMMUNITY = 2;

function formatHmx(wei: bigint, maxDecimals = 2): string {
  const num = Number(formatEther(wei));
  if (!Number.isFinite(num)) return formatEther(wei);
  return num.toLocaleString('en-US', { maximumFractionDigits: maxDecimals });
}

function pctOfCap(wei: bigint, capHmx: number = EMISSION_300Y_CONFIG.poolCapHmx): string {
  const cap = BigInt(capHmx) * 10n ** 18n;
  if (cap === 0n) return '0.00';
  const bps = (wei * 10000n) / cap;
  return (Number(bps) / 100).toFixed(2);
}

interface EraRow {
  era: number;
  yearsLabel: string;
  budgetHmx: number;
  dailyHmx: number;
  blockRewardHmx: number;
}

// Show key periods across the 300-year (100-period, -10% every 3Y) curve
const DISPLAY_ERAS = [0, 1, 2, 3, 4, 5, 6, 9, 10, 15, 20, 33, 50, 75, 99];

const GEOMETRIC_SUM_090_100 = (1 - Math.pow(0.9, 100)) / 0.1;
const ERA0_BUDGET_HMX = EMISSION_300Y_CONFIG.poolCapHmx / GEOMETRIC_SUM_090_100;

function computeEraRow(era: number): EraRow {
  const budgetHmx = ERA0_BUDGET_HMX * Math.pow(EMISSION_300Y_CONFIG.retentionFactor, era);
  const dailyHmx = budgetHmx / (EMISSION_300Y_CONFIG.halvingYears * 365);
  const blockRewardHmx = budgetHmx / EMISSION_300Y_CONFIG.halvingIntervalBlocks;
  return {
    era,
    yearsLabel: `Y${era * 3 + 1}–${(era + 1) * 3}`,
    budgetHmx,
    dailyHmx,
    blockRewardHmx,
  };
}

const SCHEDULE_ROWS: EraRow[] = DISPLAY_ERAS.map(computeEraRow);

export function EmissionVault300YCard({
  rpcUrl,
  delegationTargetAddr,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  isChainOwner,
  activeValidatorCount,
  getEffectiveGasPriceWei,
  onOpenWalletModal,
  onSwitchToTataChain,
  onRefreshWallet,
}: {
  rpcUrl: string;
  delegationTargetAddr: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  isChainOwner: boolean;
  activeValidatorCount: number;
  getEffectiveGasPriceWei: () => Promise<bigint>;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void>;
  onRefreshWallet: () => Promise<void>;
}) {
  const [vaultAddr, setVaultAddr] = useState<string>(() => getSavedEmissionVault300YAddress());
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [copiedKey, setCopiedKey] = useState<'addr' | 'link' | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);

  const [validatorTargetInput, setValidatorTargetInput] = useState<string>(
    isAddress(delegationTargetAddr) ? delegationTargetAddr : DEFAULT_DELEGATION_ADDRESS
  );
  const [miningTargetInput, setMiningTargetInput] = useState<string>(DEFAULT_MINER_ADDRESS);
  const [communityTargetInput, setCommunityTargetInput] = useState<string>(() => getSavedCommunityDistributorAddress());
  const [fundValidatorAmount, setFundValidatorAmount] = useState<string>('4000000000');
  const [fundMiningAmount, setFundMiningAmount] = useState<string>('3000000000');
  const [fundCommunityAmount, setFundCommunityAmount] = useState<string>('3000000000');

  const [simValidators, setSimValidators] = useState<string>(String(Math.max(4, activeValidatorCount || 4)));
  const [simMiners, setSimMiners] = useState<string>('100');

  const [validatorPool, setValidatorPool] = useState<PoolSnapshot | null>(null);
  const [miningPool, setMiningPool] = useState<PoolSnapshot | null>(null);
  const [communityPool, setCommunityPool] = useState<PoolSnapshot | null>(null);
  const [isThreePoolLive, setIsThreePoolLive] = useState<boolean>(false);
  const [vaultOwner, setVaultOwner] = useState<string | null>(null);

  useEffect(() => {
    if (isAddress(delegationTargetAddr)) {
      setValidatorTargetInput(delegationTargetAddr);
    }
  }, [delegationTargetAddr]);

  const loadVaultStatus = useCallback(
    async (overrideAddr?: string) => {
      const target = (overrideAddr ?? vaultAddr).trim();
      if (!target || !isAddress(target)) {
        setValidatorPool(null);
        setMiningPool(null);
        setVaultOwner(null);
        return;
      }
      setLoading(true);
      try {
        const provider = new JsonRpcProvider(rpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
          batchMaxCount: 5,
        });
        const code = await provider.getCode(target);
        if (!code || code === '0x') {
          setValidatorPool(null);
          setMiningPool(null);
          setCommunityPool(null);
          setIsThreePoolLive(false);
          setVaultOwner(null);
          setMsg({ type: 'error', text: `No contract deployed at ${target} on this RPC.` });
          return;
        }
        const vault = new Contract(target, HIMEX_EMISSION_VAULT_300Y_3POOL_ABI as InterfaceAbi, provider);
        const [ownerAddr, vRes, mRes] = await Promise.all([
          vault.owner(),
          vault.getPoolStatus(POOL_VALIDATOR),
          vault.getPoolStatus(POOL_MINING),
        ]);
        let cRes: {
          target: string;
          fundedWei: bigint;
          releasedWei: bigint;
          vestedWei: bigint;
          releasableWei: bigint;
          remainingLockedWei: bigint;
          remainingCapWei: bigint;
          startTime: bigint;
          unlockEndTime: bigint;
          era: bigint;
          currentEraBlockRewardWei: bigint;
          nextHalvingTime: bigint;
        } | null = null;
        try {
          cRes = await vault.getPoolStatus(POOL_COMMUNITY);
          setIsThreePoolLive(true);
        } catch {
          setIsThreePoolLive(false);
        }
        const parsePool = (r: {
          target: string;
          fundedWei: bigint;
          releasedWei: bigint;
          vestedWei: bigint;
          releasableWei: bigint;
          remainingLockedWei: bigint;
          remainingCapWei: bigint;
          startTime: bigint;
          unlockEndTime: bigint;
          era: bigint;
          currentEraBlockRewardWei: bigint;
          nextHalvingTime: bigint;
        }): PoolSnapshot => ({
          target: r.target,
          fundedWei: r.fundedWei,
          releasedWei: r.releasedWei,
          vestedWei: r.vestedWei,
          releasableWei: r.releasableWei,
          remainingLockedWei: r.remainingLockedWei,
          remainingCapWei: r.remainingCapWei,
          startTime: Number(r.startTime),
          unlockEndTime: Number(r.unlockEndTime),
          era: Number(r.era),
          currentEraBlockRewardWei: r.currentEraBlockRewardWei,
          nextHalvingTime: Number(r.nextHalvingTime),
        });
        setVaultOwner(ownerAddr);
        setValidatorPool(parsePool(vRes));
        setMiningPool(parsePool(mRes));
        setCommunityPool(cRes ? parsePool(cRes) : null);
        saveEmissionVault300YAddress(target);
      } catch (err: unknown) {
        const e = err as { shortMessage?: string; message?: string };
        setMsg({ type: 'error', text: e?.shortMessage || e?.message || 'Failed to read 300-year vault status.' });
      } finally {
        setLoading(false);
      }
    },
    [rpcUrl, vaultAddr]
  );

  useEffect(() => {
    if (vaultAddr && isAddress(vaultAddr)) {
      void loadVaultStatus(vaultAddr);
    }
  }, [vaultAddr, loadVaultStatus]);

  const ensureSigner = async () => {
    if (!walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      throw new Error('Connect a wallet to send this transaction.');
    }
    if (!isTataNetwork) {
      await onSwitchToTataChain();
      throw new Error('Switched to HIMEX Smart Chain (810161). Please click again.');
    }
    const browserProvider = new BrowserProvider(activeProvider);
    return browserProvider.getSigner();
  };

  const handleDeployVault = async () => {
    setMsg(null);
    if (!isAddress(validatorTargetInput.trim()) || !isAddress(miningTargetInput.trim())) {
      setMsg({ type: 'error', text: 'Enter valid Validator Delegation and PoW Miner contract addresses.' });
      return;
    }
    setBusy(true);
    try {
      const signer = await ensureSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const factory = new ContractFactory(
        HIMEX_EMISSION_VAULT_300Y_3POOL_ABI as InterfaceAbi,
        HIMEX_EMISSION_VAULT_300Y_3POOL_BYTECODE,
        signer
      );
      setMsg({ type: 'info', text: 'Confirm hardened 3-Pool HimexEmissionVault300Y_3Pool deployment in your wallet...' });
      const communityAddr = isAddress(communityTargetInput.trim()) ? communityTargetInput.trim() : ZeroAddress;
      const contract = await factory.deploy(
        TATA_CHAIN_CONFIG.ownerAddress,
        validatorTargetInput.trim(),
        miningTargetInput.trim(),
        communityAddr,
        { gasPrice }
      );
      await contract.waitForDeployment();
      const deployed = await contract.getAddress();
      setVaultAddr(deployed);
      saveEmissionVault300YAddress(deployed);
      setMsg({
        type: 'success',
        text: `3-Pool 300-Year (-10% / 3Y) Vault deployed at ${deployed}. Caps: 4B Validator, 3B Mining, 3B Community.`,
      });
      await loadVaultStatus(deployed);
      await onRefreshWallet();
    } catch (err: unknown) {
      const e = err as { shortMessage?: string; message?: string };
      setMsg({ type: 'error', text: e?.shortMessage || e?.message || 'Vault deployment failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleFundPool = async (pool: 0 | 1 | 2) => {
    setMsg(null);
    if (!isAddress(vaultAddr.trim())) {
      setMsg({ type: 'error', text: 'Deploy or load a 300-Year Vault contract address first.' });
      return;
    }
    const rawAmount = (
      pool === POOL_VALIDATOR ? fundValidatorAmount : pool === POOL_MINING ? fundMiningAmount : fundCommunityAmount
    ).trim();
    let valueWei: bigint;
    try {
      valueWei = parseEther(rawAmount);
      if (valueWei <= 0n) throw new Error('Must be greater than 0');
    } catch {
      setMsg({ type: 'error', text: 'Enter a valid HMX amount to lock.' });
      return;
    }
    setBusy(true);
    try {
      const signer = await ensureSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const abi = isThreePoolLive ? HIMEX_EMISSION_VAULT_300Y_3POOL_ABI : HIMEX_EMISSION_VAULT_300Y_ABI;
      const vault = new Contract(vaultAddr.trim(), abi as InterfaceAbi, signer);
      const poolLabel =
        pool === POOL_VALIDATOR
          ? 'Validator Pool (4B)'
          : pool === POOL_MINING
            ? 'Mining Pool (3B)'
            : 'Community RPC & Explorer Pool (3B)';
      setMsg({ type: 'info', text: `Confirm locking ${rawAmount} HMX into ${poolLabel}...` });
      const tx =
        pool === POOL_VALIDATOR
          ? await vault.fundValidatorPool({ value: valueWei, gasPrice })
          : pool === POOL_MINING
            ? await vault.fundMiningPool({ value: valueWei, gasPrice })
            : await vault.fundCommunityPool({ value: valueWei, gasPrice });
      await tx.wait();
      setMsg({
        type: 'success',
        text: `Locked ${Number(rawAmount).toLocaleString('en-US')} HMX into ${poolLabel} (tx: ${shortHash(tx.hash, 8, 6)}).`,
      });
      await loadVaultStatus(vaultAddr.trim());
      await onRefreshWallet();
    } catch (err: unknown) {
      const e = err as { shortMessage?: string; message?: string };
      setMsg({ type: 'error', text: e?.shortMessage || e?.message || 'Funding transaction failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleBindInitialTarget = async (pool: 0 | 1 | 2) => {
    setMsg(null);
    if (!isAddress(vaultAddr.trim())) return;
    const rawTarget = (
      pool === POOL_VALIDATOR ? validatorTargetInput : pool === POOL_MINING ? miningTargetInput : communityTargetInput
    ).trim();
    if (!isAddress(rawTarget)) {
      setMsg({ type: 'error', text: 'Enter a valid deployed contract address to bind.' });
      return;
    }
    setBusy(true);
    try {
      const signer = await ensureSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const abi = isThreePoolLive ? HIMEX_EMISSION_VAULT_300Y_3POOL_ABI : HIMEX_EMISSION_VAULT_300Y_ABI;
      const vault = new Contract(vaultAddr.trim(), abi as InterfaceAbi, signer);
      const poolLabel =
        pool === POOL_VALIDATOR
          ? 'Validator Pool (4B)'
          : pool === POOL_MINING
            ? 'Mining Pool (3B)'
            : 'Community RPC & Explorer Pool (3B)';
      setMsg({ type: 'info', text: `Confirm binding ${poolLabel} to ${shortHash(rawTarget, 8, 6)}...` });
      const tx = await vault.bindInitialTarget(pool, rawTarget, { gasPrice });
      await tx.wait();
      setMsg({
        type: 'success',
        text: `Bound ${poolLabel} to ${shortHash(rawTarget, 8, 6)} (tx: ${shortHash(tx.hash, 8, 6)}).`,
      });
      await loadVaultStatus(vaultAddr.trim());
    } catch (err: unknown) {
      const e = err as { shortMessage?: string; message?: string };
      setMsg({ type: 'error', text: e?.shortMessage || e?.message || 'Binding target contract failed.' });
    } finally {
      setBusy(false);
    }
  };

  const handleReleaseAll = async () => {
    setMsg(null);
    if (!isAddress(vaultAddr.trim())) return;
    setBusy(true);
    try {
      const signer = await ensureSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const abi = isThreePoolLive ? HIMEX_EMISSION_VAULT_300Y_3POOL_ABI : HIMEX_EMISSION_VAULT_300Y_ABI;
      const vault = new Contract(vaultAddr.trim(), abi as InterfaceAbi, signer);
      setMsg({ type: 'info', text: 'Confirm releasing currently vested HMX to reward pools...' });
      const tx = await vault.releaseAll({ gasPrice });
      await tx.wait();
      setMsg({
        type: 'success',
        text: `Released vested HMX to bound reward contracts (tx: ${shortHash(tx.hash, 8, 6)}).`,
      });
      await loadVaultStatus(vaultAddr.trim());
      await onRefreshWallet();
    } catch (err: unknown) {
      const e = err as { shortMessage?: string; message?: string };
      setMsg({ type: 'error', text: e?.shortMessage || e?.message || 'Nothing releasable yet or tx failed.' });
    } finally {
      setBusy(false);
    }
  };

  const simScaling = useMemo(() => {
    const valCount = Math.max(1, Number(simValidators) || 1);
    const minCount = Math.max(1, Number(simMiners) || 1);
    const vEra = Math.min(99, validatorPool?.era ?? 0);
    const mEra = Math.min(99, miningPool?.era ?? 0);
    const vRow = computeEraRow(vEra);
    const mRow = computeEraRow(mEra);
    return {
      valEra: vEra,
      minEra: mEra,
      perValBlock: vRow.blockRewardHmx / valCount,
      perValDay: vRow.dailyHmx / valCount,
      perMinBlock: (mRow.blockRewardHmx * 0.75) / minCount,
      perMinDay: (mRow.dailyHmx * 0.75) / minCount,
    };
  }, [simValidators, simMiners, validatorPool?.era, miningPool?.era]);

  const renderPoolCard = (
    title: string,
    poolId: 0 | 1 | 2,
    snapshot: PoolSnapshot | null,
    amountValue: string,
    setAmountValue: (v: string) => void
  ) => {
    const capHmx =
      poolId === POOL_VALIDATOR
        ? EMISSION_300Y_CONFIG.validatorPoolCapHmx
        : poolId === POOL_MINING
          ? EMISSION_300Y_CONFIG.miningPoolCapHmx
          : EMISSION_300Y_CONFIG.communityPoolCapHmx;
    const pct = snapshot ? pctOfCap(snapshot.fundedWei, capHmx) : '0.00';
    const displayEra = snapshot ? Math.min(99, snapshot.era) : 0;
    const eraRow = computeEraRow(displayEra);
    const targetInputValue =
      poolId === POOL_VALIDATOR ? validatorTargetInput : poolId === POOL_MINING ? miningTargetInput : communityTargetInput;
    const setTargetInputValue =
      poolId === POOL_VALIDATOR
        ? setValidatorTargetInput
        : poolId === POOL_MINING
          ? setMiningTargetInput
          : setCommunityTargetInput;
    return (
      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-xs font-semibold text-slate-900">{title}</div>
            <div className="text-[11px] text-slate-500">
              {poolId === POOL_VALIDATOR ? '4B Cap' : isThreePoolLive ? '3B Cap' : '3B Target (Legacy Vault)'} · Period #{displayEra} ({eraRow.yearsLabel}) ·{' '}
              <span className="font-mono font-medium text-slate-700">
                {(poolId === POOL_VALIDATOR ? eraRow.blockRewardHmx : eraRow.blockRewardHmx * 0.75).toFixed(4)} HMX / 12s block
              </span>
            </div>
          </div>
          <span className="text-[11px] font-mono font-semibold text-teal-800">{pct}% Funded</span>
        </div>

        <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
          <div className="h-full bg-teal-600 transition-all" style={{ width: `${Math.min(100, Number(pct))}%` }} />
        </div>

        {snapshot ? (
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div>
              <span className="text-slate-500 block">Funded</span>
              <span className="font-mono font-semibold text-slate-900">{formatHmx(snapshot.fundedWei)} HMX</span>
            </div>
            <div>
              <span className="text-slate-500 block">Locked</span>
              <span className="font-mono font-semibold text-slate-900">
                {formatHmx(snapshot.remainingLockedWei)} HMX
              </span>
            </div>
            <div>
              <span className="text-slate-500 block">Released</span>
              <span className="font-mono font-semibold text-emerald-700">{formatHmx(snapshot.releasedWei)} HMX</span>
            </div>
            <div>
              <span className="text-slate-500 block">Releasable Now</span>
              <span className="font-mono font-semibold text-teal-700">{formatHmx(snapshot.releasableWei)} HMX</span>
            </div>
            <div className="col-span-2 text-slate-500 font-mono truncate">
              Target: {snapshot.target === ZeroAddress ? 'Not bound yet (ready to bind)' : snapshot.target}
            </div>
            {snapshot.target === ZeroAddress && isChainOwner && (
              <div className="col-span-2 flex flex-wrap items-center gap-2 pt-1">
                <input
                  type="text"
                  value={targetInputValue}
                  onChange={(e) => setTargetInputValue(e.target.value)}
                  placeholder={
                    poolId === POOL_VALIDATOR
                      ? 'HimexValidatorDelegation 0x...'
                      : poolId === POOL_MINING
                        ? 'HimexPoWMiner 0x...'
                        : 'Community Reward Distributor 0x...'
                  }
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBindInitialTarget(poolId)}
                  className="px-3 py-1.5 text-[11px] font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded whitespace-nowrap"
                >
                  Bind Target
                </button>
              </div>
            )}
            {snapshot.nextHalvingTime > 0 && (
              <div className="col-span-2 text-slate-500">
                Next 10% Reduction (3Y): {new Date(snapshot.nextHalvingTime * 1000).toLocaleDateString()}
                {snapshot.unlockEndTime > 0 &&
                  ` · 300Y End: ${new Date(snapshot.unlockEndTime * 1000).toLocaleDateString()}`}
              </div>
            )}
          </div>
        ) : (
          <div className="text-[11px] text-slate-500">
            Daily Pool Budget (Era #{displayEra}):{' '}
            <span className="font-mono font-medium text-slate-700">
              {eraRow.dailyHmx.toLocaleString('en-US', { maximumFractionDigits: 0 })} HMX/day
            </span>{' '}
            — Deploy or load vault to view live balances.
          </div>
        )}

        <div className="flex flex-wrap items-end gap-2 pt-2 border-t border-slate-200">
          <div className="flex-1 min-w-[140px]">
            <label className="block text-[11px] font-medium text-slate-700 mb-1">Amount to Lock (HMX)</label>
            <input
              type="number"
              min="1"
              step="any"
              value={amountValue}
              onChange={(e) => setAmountValue(e.target.value)}
              className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
            />
          </div>
          <button
            type="button"
            disabled={busy || !vaultOwner}
            onClick={() => void handleFundPool(poolId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded whitespace-nowrap"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Lock HMX</span>
          </button>
        </div>
      </div>
    );
  };

  const totalReleasable =
    (validatorPool?.releasableWei ?? 0n) + (miningPool?.releasableWei ?? 0n) + (communityPool?.releasableWei ?? 0n);

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="p-2 rounded-lg bg-slate-900 text-white shrink-0">
            <Lock className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              300-Year Emission Vault (3B Community + 4B Validator + 3B Mining = 10B)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hardened 3-Pool Genesis Vault: 3B Community RPC &amp; Explorer + 4B Validator + 3B Mining = 10B HMX (100 periods of 3 years, −10%/3Y, 788.4M blocks @ 12s). {isThreePoolLive ? 'Live on-chain 3-Pool vault active.' : 'Upgraded in repo genesis.json — apply fresh VPS genesis reset to activate on-chain 3-Pool vault.'}
            </p>
          </div>
        </div>
        {vaultOwner && (
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadVaultStatus()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        )}
      </div>

      {/* Vault Address Load Row */}
      <div className="flex flex-wrap gap-3 items-end">
        <div className="flex-1 min-w-[240px]">
          <label className="block text-xs font-medium text-slate-700 mb-1">
            HimexEmissionVault300Y Contract Address
          </label>
          <input
            type="text"
            value={vaultAddr}
            onChange={(e) => setVaultAddr(e.target.value)}
            placeholder="0x... (Deploy below once or paste deployed vault address)"
            className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!vaultAddr.trim() || loading}
            onClick={() => {
              setMsg(null);
              void loadVaultStatus(vaultAddr);
            }}
            className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
          >
            Load Vault
          </button>
          {vaultAddr && isAddress(vaultAddr) && (
            <>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(vaultAddr);
                  setCopiedKey('addr');
                  setTimeout(() => setCopiedKey(null), 2000);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
              >
                {copiedKey === 'addr' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-700">Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  const shareUrl = `${window.location.origin}/?vault300y=${vaultAddr}`;
                  void navigator.clipboard?.writeText(shareUrl);
                  setCopiedKey('link');
                  setTimeout(() => setCopiedKey(null), 2000);
                }}
                className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap"
              >
                {copiedKey === 'link' ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-700">Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    <span>Share Link</span>
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>

      {/* Deploy New Vault */}
      {(isChainOwner || !vaultOwner) && (
        <div className="pt-3 border-t border-slate-100 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Validator Target (HimexValidatorDelegation)
              </label>
              <input
                type="text"
                value={validatorTargetInput}
                onChange={(e) => setValidatorTargetInput(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Mining Target (HimexPoWMiner)
              </label>
              <input
                type="text"
                value={miningTargetInput}
                onChange={(e) => setMiningTargetInput(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              3-Pool Target: 3B Community + 4B Validator + 3B Mining = 10B HMX · No early owner withdraw · Permissionless release()
            </span>
            {!walletAccount ? (
              <button
                type="button"
                onClick={onOpenWalletModal}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Connect Wallet</span>
              </button>
            ) : !isTataNetwork ? (
              <button
                type="button"
                onClick={() => void onSwitchToTataChain()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
              >
                <Network className="w-3.5 h-3.5" />
                <span>Switch to Chain 810161</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleDeployVault()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{busy ? 'Deploying...' : 'Deploy 300-Year Vault'}</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Three Pool Cards (3B Community + 4B Validator + 3B Mining = 10B HMX) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {isThreePoolLive && communityPool ? (
          renderPoolCard(
            'Community RPC & Explorer (3B HMX)',
            POOL_COMMUNITY,
            communityPool,
            fundCommunityAmount,
            setFundCommunityAmount
          )
        ) : (
          <div className="p-4 rounded-lg bg-teal-50/40 border border-teal-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-slate-900">Community RPC &amp; Explorer (3B HMX)</div>
                <div className="text-[11px] text-slate-500">
                  3B Cap · Period #0 (Y1–Y3) ·{' '}
                  <span className="font-mono font-medium text-teal-800">
                    {Number(EMISSION_300Y_CONFIG.pool3BEra0BlockRewardHmx).toFixed(4)} HMX / 12s block
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-mono font-semibold text-teal-800">30%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
              <div className="h-full bg-teal-700" style={{ width: '30%' }} />
            </div>
            <div className="text-[11px] text-slate-600 leading-relaxed">
              Reserved strictly for external operators (Public RPC, Explorer, Full Node, Backup &amp; Archive Node — NOT owner server). Enforced on-chain in the upgraded <span className="font-mono">HimexEmissionVault300Y_3Pool.sol</span> genesis vault.
            </div>
          </div>
        )}
        {renderPoolCard(
          'PoS Validator Pool (4B HMX)',
          POOL_VALIDATOR,
          validatorPool,
          fundValidatorAmount,
          setFundValidatorAmount
        )}
        {renderPoolCard(
          'PoW Mining Pool (3B HMX)',
          POOL_MINING,
          miningPool,
          fundMiningAmount,
          setFundMiningAmount
        )}
      </div>

      {/* Dynamic Growth Simulator */}
      <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
          <Users className="w-3.5 h-3.5 text-teal-700" />
          <span>Future Growth Scaling (Fixed 300Y Supply — Shared Dynamically)</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-600">
              Active Validators (Now or Future)
            </label>
            <input
              type="number"
              min="1"
              max="1000000"
              value={simValidators}
              onChange={(e) => setSimValidators(e.target.value)}
              className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded"
            />
            <div className="text-[11px] text-slate-600 font-mono">
              Era #{simScaling.valEra}: {simScaling.perValBlock.toFixed(4)} HMX/block ·{' '}
              {simScaling.perValDay.toLocaleString('en-US', { maximumFractionDigits: 2 })} HMX/day each
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="block text-[11px] font-medium text-slate-600">
              Active Miners (Now or Future)
            </label>
            <input
              type="number"
              min="1"
              max="10000000"
              value={simMiners}
              onChange={(e) => setSimMiners(e.target.value)}
              className="w-full px-2.5 py-1.5 font-mono bg-white border border-slate-300 rounded"
            />
            <div className="text-[11px] text-slate-600 font-mono">
              Era #{simScaling.minEra}: {simScaling.perMinBlock.toFixed(4)} HMX/block ·{' '}
              {simScaling.perMinDay.toLocaleString('en-US', { maximumFractionDigits: 2 })} HMX/day avg share
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible 300-Year (3Y Halving) Schedule Table */}
      <div className="border border-slate-200 rounded-lg overflow-hidden">
        <button
          type="button"
          onClick={() => setShowSchedule((prev) => !prev)}
          className="w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium text-slate-800 bg-slate-50 hover:bg-slate-100"
        >
          <span>300-Year Emission Schedule — 3B Community · 4B Validator · 3B Mining (−10%/3Y · 100 Periods)</span>
          {showSchedule ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
        {showSchedule && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-100 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Period</th>
                  <th className="px-3 py-2 font-medium">Years</th>
                  <th className="px-3 py-2 font-medium text-right">3B Pool (3Y)</th>
                  <th className="px-3 py-2 font-medium text-right">4B Pool (3Y)</th>
                  <th className="px-3 py-2 font-medium text-right">3B / 12s Block</th>
                  <th className="px-3 py-2 font-medium text-right">4B / 12s Block</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono">
                {SCHEDULE_ROWS.map((row) => (
                  <tr key={row.era} className="hover:bg-slate-50">
                    <td className="px-3 py-1.5 text-slate-600">#{row.era}</td>
                    <td className="px-3 py-1.5 text-slate-800">{row.yearsLabel}</td>
                    <td className="px-3 py-1.5 text-right text-teal-800">
                      {(row.budgetHmx * 0.75).toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-1.5 text-right text-slate-900">
                      {row.budgetHmx.toLocaleString('en-US', { maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold text-teal-700">
                      {(row.blockRewardHmx * 0.75).toFixed(6)}
                    </td>
                    <td className="px-3 py-1.5 text-right font-semibold text-slate-900">
                      {row.blockRewardHmx.toFixed(6)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Permissionless Release (open to all users + 24h auto-release) */}
      {vaultOwner && (
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
          <div className="space-y-0.5">
            <div className="text-slate-600">
              Total vested &amp; ready to send:{' '}
              <span className="font-mono font-semibold text-teal-800">{formatHmx(totalReleasable, 4)} HMX</span>
            </div>
            <div className="text-[11px] text-emerald-800">
              Permissionless — any user can click Release anytime, plus auto-release runs every 24h.
            </div>
          </div>
          <button
            type="button"
            disabled={busy || totalReleasable === 0n}
            onClick={() => void handleReleaseAll()}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
          >
            <Unlock className="w-3.5 h-3.5" />
            <span>Release Vested HMX</span>
          </button>
        </div>
      )}

      {msg && (
        <div
          className={`p-3 rounded-md border text-xs break-all ${
            msg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : msg.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-700'
                : 'bg-slate-50 border-slate-200 text-slate-700'
          }`}
        >
          {msg.text}
        </div>
      )}
    </div>
  );
}
