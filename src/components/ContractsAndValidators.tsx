import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  InterfaceAbi,
  JsonRpcProvider,
  formatEther,
  getAddress,
  isAddress,
  parseEther,
} from 'ethers';
import {
  ArrowDownToLine,
  Check,
  Clock,
  Copy,
  Network,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  Rocket,
  Server,
  Share2,
  ShieldCheck,
  Trash2,
  Users,
  Wallet,
} from 'lucide-react';
import {
  TataExplorerClient,
  ValidatorRecord,
  VerifiedContractSummary,
} from '../services/explorerClient';
import { formatGweiBalanceAsTata, shortHash } from './Formatters';
import {
  EMISSION_300Y_CONFIG,
  PUBLIC_VALIDATOR_REQUIRED_USDT,
  TATA_CHAIN_CONFIG,
  getSavedDelegationAddress,
  getSavedPublicValidatorAddress,
  getSavedValidatorManagerAddress,
  saveDelegationAddress,
  savePublicValidatorAddress,
  saveValidatorManagerAddress,
} from '../config/chain';
import {
  HIMEX_VALIDATOR_MANAGER_ABI,
  HIMEX_VALIDATOR_MANAGER_BYTECODE,
} from '../contracts/himexValidatorManagerArtifact';
import {
  HIMEX_VALIDATOR_DELEGATION_ABI,
  HIMEX_VALIDATOR_DELEGATION_BYTECODE,
} from '../contracts/himexValidatorDelegationArtifact';
import {
  HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI,
  HIMEX_PUBLIC_VALIDATOR_REGISTRY_BYTECODE,
} from '../contracts/himexPublicValidatorRegistryArtifact';
import {
  SelectedValidatorTarget,
  ValidatorDelegationModal,
} from './ValidatorDelegationModal';
import { ValidatorNodeModal } from './ValidatorNodeModal';
import { EmissionVault300YCard } from './EmissionVault300YCard';
import { ValidatorPoolDistributorCard } from './ValidatorPoolDistributorCard';
import { EthereumProvider } from '../hooks/useMetaMask';

export function ContractsView({
  client,
  contracts,
  rpcUrl,
  walletAccount,
  activeProvider,
  isReadOnly,
  onOpenWalletModal,
  onSelectAddress,
  onVerified,
}: {
  client: TataExplorerClient;
  contracts: VerifiedContractSummary[];
  rpcUrl: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  onOpenWalletModal: () => void;
  onSelectAddress: (addr: string) => void;
  onVerified: () => void;
}) {
  const [address, setAddress] = useState('');
  const [contractName, setContractName] = useState('');
  const [evmVersion, setEvmVersion] = useState('cancun');
  const [optimizationUsed, setOptimizationUsed] = useState(true);
  const [runs, setRuns] = useState(200);
  const [sourceCode, setSourceCode] = useState('');
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // ABI Interaction state
  const [interactAddr, setInteractAddr] = useState('');
  const [abiJson, setAbiJson] = useState('');
  const [fnName, setFnName] = useState('');
  const [fnArgs, setFnArgs] = useState('');
  const [txValueTata, setTxValueTata] = useState('0');
  const [callOutput, setCallOutput] = useState<string | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setVerifyMsg(null);
    try {
      const res = await client.verifyContract({
        address: address.trim(),
        contractName: contractName.trim(),
        compilerVersion: '0.8.24',
        evmVersion,
        optimizationUsed,
        runs: Number(runs),
        sourceCode,
      });
      setVerifyMsg(`Verified ${res.contract.name} at ${res.contract.address}`);
      setAbiJson(JSON.stringify(res.contract.abi ?? [], null, 2));
      setInteractAddr(res.contract.address);
      onVerified();
    } catch (err) {
      setVerifyMsg(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setSubmitting(false);
    }
  };

  const loadContractAbi = async (addr: string) => {
    try {
      const c = await client.getContractByAddress(addr);
      setInteractAddr(c.address);
      setAbiJson(JSON.stringify(c.abi ?? [], null, 2));
      setCallOutput(`Loaded ABI for ${c.name}`);
    } catch (err) {
      setCallOutput(err instanceof Error ? err.message : 'Unable to load contract ABI');
    }
  };

  const handleExecuteAbi = async (mode: 'read' | 'write') => {
    setCallOutput(null);
    try {
      const parsedAbi = JSON.parse(abiJson) as InterfaceAbi;
      const args = fnArgs.trim() ? (JSON.parse(`[${fnArgs}]`) as unknown[]) : [];
      if (mode === 'read') {
        const provider = new JsonRpcProvider(rpcUrl, 810161, { staticNetwork: true });
        const contract = new Contract(interactAddr.trim(), parsedAbi, provider);
        const result = await contract[fnName.trim()](...args);
        setCallOutput(typeof result === 'bigint' ? result.toString() : JSON.stringify(result, (_, v) => (typeof v === 'bigint' ? v.toString() : v), 2));
      } else {
        if (!activeProvider || !walletAccount || isReadOnly) {
          setCallOutput('Connect a signing wallet (MetaMask, Trust Wallet, WalletConnect, etc.) first.');
          onOpenWalletModal();
          return;
        }
        const provider = new BrowserProvider(activeProvider);
        const signer = await provider.getSigner();
        const contract = new Contract(interactAddr.trim(), parsedAbi, signer);
        const tx = await contract[fnName.trim()](...args, {
          value: parseEther(txValueTata || '0'),
        });
        setCallOutput(`Submitted tx: ${tx.hash}`);
        await tx.wait(1);
        setCallOutput(`Confirmed tx: ${tx.hash}`);
      }
    } catch (err) {
      setCallOutput(err instanceof Error ? err.message : 'Contract call failed');
    }
  };

  return (
    <div className="space-y-8">
      {/* Verified Contracts Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h1 className="text-lg font-semibold text-slate-900">Verified Smart Contracts</h1>
          <span className="text-xs text-slate-500 font-mono tabular-nums">{contracts.length} verified</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-medium">Contract Name</th>
                <th className="py-3 px-4 font-medium">Address</th>
                <th className="py-3 px-4 font-medium">Compiler</th>
                <th className="py-3 px-4 font-medium">EVM</th>
                <th className="py-3 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {contracts.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-sm text-slate-500">
                    No contracts verified yet. Deploy a Solidity contract and verify its source below.
                  </td>
                </tr>
              )}
              {contracts.map((c) => (
                <tr key={c.address} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-slate-900">{c.name}</td>
                  <td className="py-3 px-4 font-mono text-xs">
                    <button type="button" onClick={() => onSelectAddress(c.address)} className="text-teal-700 hover:underline">
                      {shortHash(c.address, 10, 8)}
                    </button>
                  </td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{c.compiler_version}</td>
                  <td className="py-3 px-4 font-mono text-xs text-slate-600">{c.evm_version}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => void loadContractAbi(c.address)}
                      className="text-xs font-medium text-teal-700 hover:underline"
                    >
                      Load ABI
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Verify + ABI Interaction Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <h2 className="text-base font-semibold text-slate-900 mb-1">Verify Solidity Contract</h2>
          <p className="text-xs text-slate-500 mb-4">
            Compiles Solidity 0.8.24 source against deployed bytecode on HIMEX Smart Chain.
          </p>
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Contract Address</label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                  placeholder="0x..."
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Contract Name</label>
                <input
                  type="text"
                  required
                  value={contractName}
                  onChange={(e) => setContractName(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md"
                  placeholder="WHMX"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">EVM Target</label>
                <select
                  value={evmVersion}
                  onChange={(e) => setEvmVersion(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="cancun">cancun</option>
                  <option value="shanghai">shanghai</option>
                  <option value="paris">paris</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Optimizer</label>
                <select
                  value={optimizationUsed ? 'yes' : 'no'}
                  onChange={(e) => setOptimizationUsed(e.target.value === 'yes')}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md bg-white"
                >
                  <option value="yes">Enabled</option>
                  <option value="no">Disabled</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Runs</label>
                <input
                  type="number"
                  value={runs}
                  onChange={(e) => setRuns(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Solidity Source Code</label>
              <textarea
                rows={7}
                required
                value={sourceCode}
                onChange={(e) => setSourceCode(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                placeholder="// SPDX-License-Identifier: Apache-2.0&#10;pragma solidity 0.8.24;..."
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md transition-colors"
            >
              {submitting ? 'Compiling & Matching...' : 'Verify and Publish'}
            </button>
            {verifyMsg && <p className="text-xs font-mono text-slate-700 break-all">{verifyMsg}</p>}
          </form>
        </div>

        {/* Read / Write ABI Panel */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 mb-1">Contract ABI Interaction</h2>
            <p className="text-xs text-slate-500">
              Query read-only methods via JSON-RPC or execute state writes via MetaMask.
            </p>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Contract Address</label>
            <input
              type="text"
              value={interactAddr}
              onChange={(e) => setInteractAddr(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              placeholder="0x..."
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Contract ABI (JSON)</label>
            <textarea
              rows={4}
              value={abiJson}
              onChange={(e) => setAbiJson(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              placeholder='[{"type":"function","name":"totalSupply","inputs":[],"outputs":[{"type":"uint256"}],"stateMutability":"view"}]'
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Function Name</label>
              <input
                type="text"
                value={fnName}
                onChange={(e) => setFnName(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                placeholder="balanceOf"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Arguments (CSV JSON)</label>
              <input
                type="text"
                value={fnArgs}
                onChange={(e) => setFnArgs(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
                placeholder='"0x..."'
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Value (HMX)</label>
              <input
                type="text"
                value={txValueTata}
                onChange={(e) => setTxValueTata(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => void handleExecuteAbi('read')}
              className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded-md"
            >
              Read (eth_call)
            </button>
            <button
              type="button"
              onClick={() => void handleExecuteAbi('write')}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md"
            >
              Write via Wallet
            </button>
          </div>
          {callOutput && (
            <pre className="text-xs font-mono bg-slate-50 border border-slate-200 rounded p-3 overflow-x-auto whitespace-pre-wrap">
              {callOutput}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}

interface ManagedValidatorItem {
  id: string;
  name: string;
  operator: string;
  blsPubkey: string;
  commissionBps: number;
  stakedWei: bigint;
  active: boolean;
}

interface PublicValidatorItem {
  id: string;
  name: string;
  operator: string;
  blsPubkey: string;
  commissionBps: number;
  stakedWei: bigint;
  exitUnlockAt: number;
  active: boolean;
  exited: boolean;
  createdAt: number;
}

const DEFAULT_LIVE_HMX_PRICE_USD = '0.001';
const DEFAULT_PUBLIC_UNBONDING_SECONDS = 7 * 86400;

function parseUsd8(raw: string): bigint {
  const cleaned = raw.trim().replace(/[^0-9.]/g, '');
  if (!cleaned) return 0n;
  const [wholeRaw, fracRaw = ''] = cleaned.split('.');
  const whole = wholeRaw ? BigInt(wholeRaw) : 0n;
  const frac = BigInt(fracRaw.slice(0, 8).padEnd(8, '0'));
  return whole * 100_000_000n + frac;
}

function formatUsd8(val: bigint): string {
  const num = Number(val) / 1e8;
  return num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function computeRequiredStakeWei(bondUsdt8: bigint, priceUsd8: bigint): bigint {
  if (bondUsdt8 <= 0n || priceUsd8 <= 0n) return 0n;
  return (bondUsdt8 * 10n ** 18n + (priceUsd8 - 1n)) / priceUsd8;
}

function formatWeiCeilDecimals(wei: bigint, decimals = 6): string {
  const scale = 10n ** BigInt(18 - decimals);
  const rounded = (wei + scale - 1n) / scale;
  const whole = rounded / 10n ** BigInt(decimals);
  const frac = (rounded % 10n ** BigInt(decimals)).toString().padStart(decimals, '0');
  const trimmedFrac = frac.replace(/0+$/, '');
  return trimmedFrac ? `${whole.toString()}.${trimmedFrac}` : whole.toString();
}

function formatDurationLabel(seconds: number): string {
  if (seconds <= 0) return 'Instant';
  if (seconds % 86400 === 0) {
    const d = seconds / 86400;
    return `${d} ${d === 1 ? 'day' : 'days'}`;
  }
  if (seconds % 3600 === 0) {
    const h = seconds / 3600;
    return `${h} ${h === 1 ? 'hour' : 'hours'}`;
  }
  return `${Math.ceil(seconds / 60)} min`;
}

export function ValidatorsView({
  validators,
  apiUrl,
  rpcUrl,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  onOpenWalletModal,
  onSwitchToTataChain,
  onRefreshWallet,
}: {
  validators: ValidatorRecord[];
  apiUrl: string;
  rpcUrl: string;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void>;
  onRefreshWallet: () => Promise<void>;
}) {
  const { effectiveApiUrl, effectiveRpcUrl } = (() => {
    if (typeof window === 'undefined') return { effectiveApiUrl: apiUrl, effectiveRpcUrl: rpcUrl };
    const host = window.location.hostname.toLowerCase();
    const isPreviewHost = host.endsWith('.run.app') || host === 'localhost' || host === '127.0.0.1';
    return {
      effectiveApiUrl: isPreviewHost && apiUrl.includes(host) ? `${TATA_CHAIN_CONFIG.explorerUrl}/api/v1` : apiUrl,
      effectiveRpcUrl: isPreviewHost && rpcUrl.includes(host) ? TATA_CHAIN_CONFIG.rpcUrl : rpcUrl,
    };
  })();

  // Owner-only Validator Manager state
  const [managerAddr, setManagerAddr] = useState<string>(() => getSavedValidatorManagerAddress());
  const [managerOwner, setManagerOwner] = useState<string | null>(null);
  const [managedList, setManagedList] = useState<ManagedValidatorItem[]>([]);
  const [loadingManager, setLoadingManager] = useState(false);
  const [deployingManager, setDeployingManager] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [managerMsg, setManagerMsg] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);

  // Active sub-panels: create, edit, withdraw, delete confirm
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createOperator, setCreateOperator] = useState(TATA_CHAIN_CONFIG.ownerAddress);
  const [createBls, setCreateBls] = useState('');
  const [createCommissionPct, setCreateCommissionPct] = useState('5');
  const [createStakeTata, setCreateStakeTata] = useState('32');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editOperator, setEditOperator] = useState('');
  const [editBls, setEditBls] = useState('');
  const [editCommissionPct, setEditCommissionPct] = useState('5');
  const [editActive, setEditActive] = useState(true);
  const [editAddStakeTata, setEditAddStakeTata] = useState('');

  const [withdrawingId, setWithdrawingId] = useState<string | null>(null);
  const [withdrawAmountTata, setWithdrawAmountTata] = useState('');
  const [withdrawRecipient, setWithdrawRecipient] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Per-validator Delegation Vault state
  const [delegationAddr, setDelegationAddr] = useState<string>(() => getSavedDelegationAddress());
  const [selectedDelegateValidator, setSelectedDelegateValidator] =
    useState<SelectedValidatorTarget | null>(null);
  const [showValidatorNodeModal, setShowValidatorNodeModal] = useState(false);
  const [vaultOverview, setVaultOverview] = useState<{
    totalStakedTata: string;
    rewardReserveTata: string;
    pendingUnstakeTata: string;
    aprPct: string;
    minStakeTata: string;
  } | null>(null);
  const [vaultDeployReserve, setVaultDeployReserve] = useState('1000');
  const [vaultFundReserve, setVaultFundReserve] = useState('500');
  const [vaultBusy, setVaultBusy] = useState(false);
  const [vaultMsg, setVaultMsg] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [discoveringVault, setDiscoveringVault] = useState(false);
  const [copiedVaultText, setCopiedVaultText] = useState<'addr' | 'link' | null>(null);

  // Permissionless Public Validator Registry ($5,500 USDT in native HMX) state
  const [publicRegAddr, setPublicRegAddr] = useState<string>(() => getSavedPublicValidatorAddress());
  const [publicRegOwner, setPublicRegOwner] = useState<string | null>(null);
  const [publicRegPaused, setPublicRegPaused] = useState(false);
  const [publicRequiredBondUsdt8, setPublicRequiredBondUsdt8] = useState<bigint>(
    BigInt(PUBLIC_VALIDATOR_REQUIRED_USDT) * 100_000_000n
  );
  const [publicPriceUsd8, setPublicPriceUsd8] = useState<bigint>(parseUsd8(DEFAULT_LIVE_HMX_PRICE_USD));
  const [publicRequiredStakeWei, setPublicRequiredStakeWei] = useState<bigint>(() =>
    computeRequiredStakeWei(
      BigInt(PUBLIC_VALIDATOR_REQUIRED_USDT) * 100_000_000n,
      parseUsd8(DEFAULT_LIVE_HMX_PRICE_USD)
    )
  );
  const [publicUnbondingSec, setPublicUnbondingSec] = useState<number>(DEFAULT_PUBLIC_UNBONDING_SECONDS);
  const [publicTotalStakedWei, setPublicTotalStakedWei] = useState<bigint>(0n);
  const [publicValidators, setPublicValidators] = useState<PublicValidatorItem[]>([]);
  const [loadingPublicReg, setLoadingPublicReg] = useState(false);
  const [discoveringPublicReg, setDiscoveringPublicReg] = useState(false);
  const [deployingPublicReg, setDeployingPublicReg] = useState(false);
  const [publicBusy, setPublicBusy] = useState(false);
  const [publicMsg, setPublicMsg] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [copiedPublicText, setCopiedPublicText] = useState<'addr' | 'link' | null>(null);

  const [liveHmxPriceUsdt, setLiveHmxPriceUsdt] = useState<string>(DEFAULT_LIVE_HMX_PRICE_USD);
  const [adminPriceInput, setAdminPriceInput] = useState<string>(DEFAULT_LIVE_HMX_PRICE_USD);
  const [adminBondInput, setAdminBondInput] = useState<string>(String(PUBLIC_VALIDATOR_REQUIRED_USDT));

  const [pubRegName, setPubRegName] = useState('');
  const [pubRegBls, setPubRegBls] = useState('');
  const [pubRegCommissionPct, setPubRegCommissionPct] = useState('5');
  const [pubRegStakeHmx, setPubRegStakeHmx] = useState<string>(() =>
    formatWeiCeilDecimals(
      computeRequiredStakeWei(
        BigInt(PUBLIC_VALIDATOR_REQUIRED_USDT) * 100_000_000n,
        parseUsd8(DEFAULT_LIVE_HMX_PRICE_USD)
      ),
      6
    )
  );
  const [pubStakeEditedManually, setPubStakeEditedManually] = useState(false);

  const [pubTopUpId, setPubTopUpId] = useState<string | null>(null);
  const [pubTopUpAmount, setPubTopUpAmount] = useState('100');
  const [pubEditId, setPubEditId] = useState<string | null>(null);
  const [pubEditName, setPubEditName] = useState('');
  const [pubEditBls, setPubEditBls] = useState('');
  const [pubEditCommissionPct, setPubEditCommissionPct] = useState('5');

  const isChainOwner =
    Boolean(walletAccount) && walletAccount!.toLowerCase() === TATA_CHAIN_CONFIG.ownerAddress.toLowerCase();
  const isManagerOwner =
    Boolean(managerOwner && walletAccount) && managerOwner!.toLowerCase() === walletAccount!.toLowerCase();
  const canManageValidators = isChainOwner || isManagerOwner;
  const isPublicRegOwner =
    Boolean(publicRegOwner && walletAccount) && publicRegOwner!.toLowerCase() === walletAccount!.toLowerCase();
  const canAdminPublicReg = isChainOwner || isPublicRegOwner;

  const getEffectiveGasPriceWei = useCallback(async (): Promise<bigint> => {
    try {
      const gasCfg = await new TataExplorerClient(effectiveApiUrl, effectiveRpcUrl).getGasConfig();
      if (gasCfg.gasPriceWei && BigInt(gasCfg.gasPriceWei) > 0n) {
        return BigInt(gasCfg.gasPriceWei);
      }
      if (gasCfg.configuredGasPriceWei && BigInt(gasCfg.configuredGasPriceWei) > 0n) {
        return BigInt(gasCfg.configuredGasPriceWei);
      }
    } catch {
      // fall back to RPC fee data
    }
    try {
      const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
        staticNetwork: true,
      });
      const feeData = await provider.getFeeData();
      if (feeData.gasPrice && feeData.gasPrice > 0n) return feeData.gasPrice;
    } catch {
      // fall back to live observed floor
    }
    return 32_840_722_495n;
  }, [effectiveApiUrl, effectiveRpcUrl]);

  const loadValidatorManager = useCallback(
    async (targetAddr?: string) => {
      const addr = (targetAddr ?? managerAddr).trim();
      if (!addr) {
        setManagerOwner(null);
        setManagedList([]);
        return;
      }
      if (!isAddress(addr)) {
        setManagerMsg({ type: 'error', text: 'Enter a valid 42-character HimexValidatorManager contract address.' });
        return;
      }
      const checksum = getAddress(addr);
      setLoadingManager(true);
      try {
        const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const code = await provider.getCode(checksum);
        if (code === '0x') {
          throw new Error('No HimexValidatorManager contract deployed at this address.');
        }
        const contract = new Contract(checksum, HIMEX_VALIDATOR_MANAGER_ABI, provider);
        const [ownerAddr, rawList] = await Promise.all([
          contract.owner() as Promise<string>,
          contract.getAllValidators() as Promise<
            Array<{
              id: bigint;
              name: string;
              operator: string;
              blsPubkey: string;
              commissionBps: bigint;
              stakedWei: bigint;
              active: boolean;
            }>
          >,
        ]);
        setManagerOwner(ownerAddr);
        setManagedList(
          rawList.map((v) => ({
            id: v.id.toString(),
            name: v.name,
            operator: v.operator,
            blsPubkey: v.blsPubkey,
            commissionBps: Number(v.commissionBps),
            stakedWei: BigInt(v.stakedWei),
            active: Boolean(v.active),
          }))
        );
        saveValidatorManagerAddress(checksum);
        setManagerAddr(checksum);
      } catch (err) {
        setManagerMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to load HimexValidatorManager.',
        });
      } finally {
        setLoadingManager(false);
      }
    },
    [effectiveRpcUrl, managerAddr]
  );

  useEffect(() => {
    if (managerAddr && isAddress(managerAddr)) {
      void loadValidatorManager(managerAddr);
    }
  }, []);

  const requireOwnerSigner = async () => {
    if (!activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      throw new Error('Connect your owner wallet first.');
    }
    if (!canManageValidators) {
      throw new Error('Permission denied: Only the official owner wallet can manage validators.');
    }
    if (!isTataNetwork) {
      await onSwitchToTataChain();
      throw new Error('Switch your wallet to HIMEX Smart Chain (Chain 810161) and try again.');
    }
    const browserProv = new BrowserProvider(activeProvider);
    return browserProv.getSigner();
  };

  const handleDeployValidatorManager = async () => {
    setManagerMsg(null);
    setDeployingManager(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      setManagerMsg({ type: 'info', text: 'Confirm HimexValidatorManager deployment in your wallet...' });
      const factory = new ContractFactory(
        HIMEX_VALIDATOR_MANAGER_ABI,
        HIMEX_VALIDATOR_MANAGER_BYTECODE,
        signer
      );
      const deployed = await factory.deploy(TATA_CHAIN_CONFIG.ownerAddress, { gasPrice });
      setManagerMsg({
        type: 'info',
        text: `Deploying Owner Validator Manager (${shortHash(deployed.deploymentTransaction()?.hash ?? '')})...`,
      });
      await deployed.waitForDeployment();
      const addr = await deployed.getAddress();
      saveValidatorManagerAddress(addr);
      setManagerAddr(addr);
      setManagerMsg({ type: 'success', text: `Owner Validator Manager deployed at ${addr}!` });
      await loadValidatorManager(addr);
    } catch (err) {
      setManagerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to deploy HimexValidatorManager.',
      });
    } finally {
      setDeployingManager(false);
    }
  };

  const handleCreateValidator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerAddr) return;
    setManagerMsg(null);
    setActionBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const operatorAddr = getAddress((createOperator.trim() || walletAccount!).trim());
      const commissionBps = Math.round(Number(createCommissionPct) * 100);
      const stakeWei = createStakeTata.trim() ? parseEther(createStakeTata.trim()) : 0n;
      const contract = new Contract(managerAddr, HIMEX_VALIDATOR_MANAGER_ABI, signer);
      const tx = await contract.createValidator(
        createName.trim(),
        operatorAddr,
        createBls.trim(),
        commissionBps,
        { value: stakeWei, gasPrice }
      );
      setManagerMsg({ type: 'info', text: `Creating validator (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setManagerMsg({ type: 'success', text: `Validator "${createName.trim()}" created successfully!` });
      setCreateName('');
      setCreateBls('');
      setShowCreateForm(false);
      await Promise.all([loadValidatorManager(managerAddr), onRefreshWallet()]);
    } catch (err) {
      setManagerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Create validator failed.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleEditValidator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerAddr || !editingId) return;
    setManagerMsg(null);
    setActionBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const operatorAddr = getAddress(editOperator.trim());
      const commissionBps = Math.round(Number(editCommissionPct) * 100);
      const contract = new Contract(managerAddr, HIMEX_VALIDATOR_MANAGER_ABI, signer);
      const tx = await contract.editValidator(
        BigInt(editingId),
        editName.trim(),
        operatorAddr,
        editBls.trim(),
        commissionBps,
        editActive,
        { gasPrice }
      );
      setManagerMsg({ type: 'info', text: `Saving validator #${editingId} edits (${shortHash(tx.hash)})...` });
      await tx.wait(1);

      if (editAddStakeTata.trim() && Number(editAddStakeTata) > 0) {
        const stakeTx = await contract.addValidatorStake(BigInt(editingId), {
          value: parseEther(editAddStakeTata.trim()),
          gasPrice,
        });
        setManagerMsg({ type: 'info', text: `Adding ${editAddStakeTata} HMX stake (${shortHash(stakeTx.hash)})...` });
        await stakeTx.wait(1);
      }

      setManagerMsg({ type: 'success', text: `Validator #${editingId} updated!` });
      setEditingId(null);
      setEditAddStakeTata('');
      await Promise.all([loadValidatorManager(managerAddr), onRefreshWallet()]);
    } catch (err) {
      setManagerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Edit validator failed.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleWithdrawValidator = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!managerAddr || !withdrawingId) return;
    setManagerMsg(null);
    setActionBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const amountWei = parseEther(withdrawAmountTata.trim());
      const recipient = getAddress((withdrawRecipient.trim() || walletAccount!).trim());
      const contract = new Contract(managerAddr, HIMEX_VALIDATOR_MANAGER_ABI, signer);
      const tx = await contract.withdrawValidator(BigInt(withdrawingId), amountWei, recipient, { gasPrice });
      setManagerMsg({
        type: 'info',
        text: `Withdrawing ${withdrawAmountTata} HMX from validator #${withdrawingId} (${shortHash(tx.hash)})...`,
      });
      await tx.wait(1);
      setManagerMsg({
        type: 'success',
        text: `Withdrew ${withdrawAmountTata} HMX from validator #${withdrawingId} to ${shortHash(recipient)}!`,
      });
      setWithdrawingId(null);
      setWithdrawAmountTata('');
      await Promise.all([loadValidatorManager(managerAddr), onRefreshWallet()]);
    } catch (err) {
      setManagerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Withdraw validator failed.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const handleDeleteValidator = async (id: string) => {
    if (!managerAddr) return;
    setManagerMsg(null);
    setActionBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const recipient = getAddress(walletAccount!);
      const contract = new Contract(managerAddr, HIMEX_VALIDATOR_MANAGER_ABI, signer);
      const tx = await contract.deleteValidator(BigInt(id), recipient, { gasPrice });
      setManagerMsg({
        type: 'info',
        text: `Deleting validator #${id} & refunding remaining stake (${shortHash(tx.hash)})...`,
      });
      await tx.wait(1);
      setManagerMsg({
        type: 'success',
        text: `Validator #${id} deleted and remaining HMX stake refunded to ${shortHash(recipient)}!`,
      });
      setConfirmDeleteId(null);
      await Promise.all([loadValidatorManager(managerAddr), onRefreshWallet()]);
    } catch (err) {
      setManagerMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Delete validator failed.',
      });
    } finally {
      setActionBusy(false);
    }
  };

  const loadDelegationVaultOverview = useCallback(
    async (addrOverride?: string) => {
      const target = (addrOverride ?? delegationAddr).trim();
      if (!target) {
        setVaultOverview(null);
        return;
      }
      if (!isAddress(target)) {
        setVaultMsg({ type: 'error', text: 'Enter a valid 42-character HimexValidatorDelegation contract address.' });
        return;
      }
      const checksum = getAddress(target);
      try {
        const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const code = await provider.getCode(checksum);
        if (code === '0x') {
          throw new Error('No HimexValidatorDelegation contract deployed at this address.');
        }
        const vault = new Contract(checksum, HIMEX_VALIDATOR_DELEGATION_ABI, provider);
        const [totalStaked, reserve, pendingUnstake, aprBps, minStake] = await Promise.all([
          vault.totalStakedAllValidatorsWei() as Promise<bigint>,
          vault.rewardReserveWei() as Promise<bigint>,
          vault.totalPendingUnstakeAllWei() as Promise<bigint>,
          vault.aprBps() as Promise<bigint>,
          vault.minStakeWei() as Promise<bigint>,
        ]);
        setVaultOverview({
          totalStakedTata: Number(formatEther(totalStaked)).toLocaleString(undefined, { maximumFractionDigits: 4 }),
          rewardReserveTata: Number(formatEther(reserve)).toLocaleString(undefined, { maximumFractionDigits: 4 }),
          pendingUnstakeTata: Number(formatEther(pendingUnstake)).toLocaleString(undefined, { maximumFractionDigits: 4 }),
          aprPct: (Number(aprBps) / 100).toFixed(2),
          minStakeTata: Number(formatEther(minStake)).toLocaleString(undefined, { maximumFractionDigits: 4 }),
        });
        saveDelegationAddress(checksum);
        setDelegationAddr(checksum);
      } catch (err) {
        setVaultOverview(null);
        setVaultMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to query HimexValidatorDelegation.',
        });
      }
    },
    [delegationAddr, effectiveRpcUrl]
  );

  useEffect(() => {
    let active = true;
    const initVault = async () => {
      if (delegationAddr && isAddress(delegationAddr)) {
        await loadDelegationVaultOverview(delegationAddr);
        return;
      }
      setDiscoveringVault(true);
      try {
        const client = new TataExplorerClient(effectiveApiUrl, effectiveRpcUrl);
        const found = await client.discoverDelegationVault(TATA_CHAIN_CONFIG.ownerAddress);
        if (active && found) {
          saveDelegationAddress(found);
          setDelegationAddr(found);
          await loadDelegationVaultOverview(found);
        }
      } finally {
        if (active) setDiscoveringVault(false);
      }
    };
    void initVault();
    return () => {
      active = false;
    };
  }, []);

  const loadPublicValidatorRegistry = useCallback(
    async (addrOverride?: string) => {
      const target = (addrOverride ?? publicRegAddr).trim();
      if (!target) {
        setPublicRegOwner(null);
        setPublicValidators([]);
        return;
      }
      if (!isAddress(target)) {
        setPublicMsg({
          type: 'error',
          text: 'Enter a valid 42-character HimexPublicValidatorRegistry contract address.',
        });
        return;
      }
      const checksum = getAddress(target);
      setLoadingPublicReg(true);
      try {
        const provider = new JsonRpcProvider(effectiveRpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
          staticNetwork: true,
        });
        const code = await provider.getCode(checksum);
        if (code === '0x') {
          throw new Error('No HimexPublicValidatorRegistry contract deployed at this address.');
        }
        const reg = new Contract(checksum, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, provider);
        const [ownerAddr, bondUsdt8, priceUsd8, reqStakeWei, unbondSec, totalStaked, isPaused, rawList] =
          await Promise.all([
            reg.owner() as Promise<string>,
            reg.requiredBondUsdt8() as Promise<bigint>,
            reg.hmxPriceUsd8() as Promise<bigint>,
            reg.requiredStakeWei() as Promise<bigint>,
            reg.unbondingSeconds() as Promise<bigint>,
            reg.totalStakedWei() as Promise<bigint>,
            reg.paused() as Promise<boolean>,
            reg.getAllValidators() as Promise<
              Array<{
                id: bigint;
                name: string;
                operator: string;
                blsPubkey: string;
                commissionBps: bigint;
                stakedWei: bigint;
                exitUnlockAt: bigint;
                active: boolean;
                exited: boolean;
                createdAt: bigint;
              }>
            >,
          ]);
        setPublicRegOwner(ownerAddr);
        setPublicRequiredBondUsdt8(BigInt(bondUsdt8));
        setPublicPriceUsd8(BigInt(priceUsd8));
        setPublicRequiredStakeWei(BigInt(reqStakeWei));
        setPublicUnbondingSec(Number(unbondSec));
        setPublicTotalStakedWei(BigInt(totalStaked));
        setPublicRegPaused(Boolean(isPaused));
        setAdminPriceInput((Number(priceUsd8) / 1e8).toString());
        setAdminBondInput((Number(bondUsdt8) / 1e8).toString());
        if (!pubStakeEditedManually) {
          setPubRegStakeHmx(formatWeiCeilDecimals(BigInt(reqStakeWei), 6));
        }
        setPublicValidators(
          rawList.map((v) => ({
            id: v.id.toString(),
            name: v.name,
            operator: v.operator,
            blsPubkey: v.blsPubkey,
            commissionBps: Number(v.commissionBps),
            stakedWei: BigInt(v.stakedWei),
            exitUnlockAt: Number(v.exitUnlockAt),
            active: Boolean(v.active),
            exited: Boolean(v.exited),
            createdAt: Number(v.createdAt),
          }))
        );
        savePublicValidatorAddress(checksum);
        setPublicRegAddr(checksum);
      } catch (err) {
        setPublicRegOwner(null);
        setPublicValidators([]);
        setPublicMsg({
          type: 'error',
          text: err instanceof Error ? err.message : 'Unable to load Public Validator Registry.',
        });
      } finally {
        setLoadingPublicReg(false);
      }
    },
    [effectiveRpcUrl, publicRegAddr, pubStakeEditedManually]
  );

  useEffect(() => {
    let active = true;
    const initPublicPortal = async () => {
      const apiClient = new TataExplorerClient(effectiveApiUrl, effectiveRpcUrl);
      try {
        const stats = await apiClient.getStats();
        const priceStr = stats.hmxPriceUsdt?.trim();
        const priceNum = priceStr ? Number(priceStr) : 0;
        if (active && priceStr && Number.isFinite(priceNum) && priceNum > 0) {
          setLiveHmxPriceUsdt(priceStr);
          setAdminPriceInput(priceStr);
          const p8 = parseUsd8(priceStr);
          const bond8 = BigInt(PUBLIC_VALIDATOR_REQUIRED_USDT) * 100_000_000n;
          const previewWei = computeRequiredStakeWei(bond8, p8);
          if (!publicRegAddr) {
            setPublicPriceUsd8(p8);
            setPublicRequiredStakeWei(previewWei);
            setPubRegStakeHmx(formatWeiCeilDecimals(previewWei, 6));
          }
        }
      } catch {
        // retain default live price preview
      }

      if (publicRegAddr && isAddress(publicRegAddr)) {
        await loadPublicValidatorRegistry(publicRegAddr);
        return;
      }

      setDiscoveringPublicReg(true);
      try {
        const found = await apiClient.discoverPublicValidatorRegistry(TATA_CHAIN_CONFIG.ownerAddress);
        if (active && found) {
          savePublicValidatorAddress(found);
          setPublicRegAddr(found);
          await loadPublicValidatorRegistry(found);
        }
      } finally {
        if (active) setDiscoveringPublicReg(false);
      }
    };
    void initPublicPortal();
    return () => {
      active = false;
    };
  }, []);

  const requirePublicSigner = async () => {
    if (!activeProvider || !walletAccount || isReadOnly) {
      onOpenWalletModal();
      throw new Error('Connect your wallet first.');
    }
    if (!isTataNetwork) {
      await onSwitchToTataChain();
      throw new Error('Switch your wallet to HIMEX Smart Chain (Chain 810161) and try again.');
    }
    const browserProv = new BrowserProvider(activeProvider);
    return browserProv.getSigner();
  };

  const handleDeployPublicRegistry = async () => {
    setPublicMsg(null);
    setDeployingPublicReg(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const price8 = parseUsd8(liveHmxPriceUsdt) || parseUsd8(DEFAULT_LIVE_HMX_PRICE_USD);
      const bond8 = BigInt(PUBLIC_VALIDATOR_REQUIRED_USDT) * 100_000_000n;
      setPublicMsg({
        type: 'info',
        text: 'Confirm HimexPublicValidatorRegistry ($5,500 USDT bond) deployment in your wallet...',
      });
      const factory = new ContractFactory(
        HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI,
        HIMEX_PUBLIC_VALIDATOR_REGISTRY_BYTECODE,
        signer
      );
      const deployed = await factory.deploy(
        TATA_CHAIN_CONFIG.ownerAddress,
        price8,
        bond8,
        BigInt(DEFAULT_PUBLIC_UNBONDING_SECONDS),
        { gasPrice }
      );
      setPublicMsg({
        type: 'info',
        text: `Deploying Public Validator Registry (${shortHash(deployed.deploymentTransaction()?.hash ?? '')})...`,
      });
      await deployed.waitForDeployment();
      const addr = await deployed.getAddress();
      savePublicValidatorAddress(addr);
      setPublicRegAddr(addr);
      setPublicMsg({
        type: 'success',
        text: `Public Validator Registry deployed at ${addr}! Normal users can now register with $${PUBLIC_VALIDATOR_REQUIRED_USDT.toLocaleString()} USDT in HMX.`,
      });
      await Promise.all([loadPublicValidatorRegistry(addr), onRefreshWallet()]);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to deploy Public Validator Registry.',
      });
    } finally {
      setDeployingPublicReg(false);
    }
  };

  const handlePublicRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublicMsg(null);
    if (!publicRegAddr || !publicRegOwner) {
      setPublicMsg({
        type: 'error',
        text: 'The Public Validator Registry contract is not deployed yet. Ask the chain owner to deploy it above.',
      });
      return;
    }
    setPublicBusy(true);
    try {
      const signer = await requirePublicSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const stakeWei = parseEther(pubRegStakeHmx.trim() || '0');
      if (stakeWei < publicRequiredStakeWei) {
        const minFormatted = formatWeiCeilDecimals(publicRequiredStakeWei, 6);
        throw new Error(
          `Minimum stake required is ${minFormatted} HMX ($${formatUsd8(publicRequiredBondUsdt8)} USDT).`
        );
      }
      const commissionBps = Math.round(Number(pubRegCommissionPct) * 100);
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.registerValidator(pubRegName.trim(), pubRegBls.trim(), commissionBps, {
        value: stakeWei,
        gasPrice,
      });
      setPublicMsg({ type: 'info', text: `Registering validator (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setPublicMsg({
        type: 'success',
        text: `Validator "${pubRegName.trim()}" registered with ${formatWeiCeilDecimals(stakeWei, 4)} HMX bond!`,
      });
      setPubRegName('');
      setPubRegBls('');
      setPubStakeEditedManually(false);
      await Promise.all([loadPublicValidatorRegistry(publicRegAddr), onRefreshWallet()]);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Public validator registration failed.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicTopUp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicRegAddr || !pubTopUpId) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requirePublicSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const amountWei = parseEther(pubTopUpAmount.trim() || '0');
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.topUpValidatorStake(BigInt(pubTopUpId), { value: amountWei, gasPrice });
      setPublicMsg({ type: 'info', text: `Adding stake to validator #${pubTopUpId} (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setPublicMsg({
        type: 'success',
        text: `Added ${pubTopUpAmount} HMX stake to public validator #${pubTopUpId}!`,
      });
      setPubTopUpId(null);
      await Promise.all([loadPublicValidatorRegistry(publicRegAddr), onRefreshWallet()]);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Top up stake failed.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!publicRegAddr || !pubEditId) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requirePublicSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const commissionBps = Math.round(Number(pubEditCommissionPct) * 100);
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.editMyValidator(BigInt(pubEditId), pubEditName.trim(), pubEditBls.trim(), commissionBps, {
        gasPrice,
      });
      setPublicMsg({ type: 'info', text: `Saving validator #${pubEditId} (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setPublicMsg({ type: 'success', text: `Public validator #${pubEditId} updated!` });
      setPubEditId(null);
      await loadPublicValidatorRegistry(publicRegAddr);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Update validator failed.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicRequestExit = async (id: string) => {
    if (!publicRegAddr) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requirePublicSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.requestExit(BigInt(id), { gasPrice });
      setPublicMsg({ type: 'info', text: `Requesting exit for validator #${id} (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setPublicMsg({
        type: 'success',
        text: `Exit requested for validator #${id}. You can claim your bonded HMX after unbonding completes.`,
      });
      await loadPublicValidatorRegistry(publicRegAddr);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Request exit failed.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicClaimExit = async (id: string) => {
    if (!publicRegAddr || !walletAccount) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requirePublicSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.claimExit(BigInt(id), getAddress(walletAccount), { gasPrice });
      setPublicMsg({ type: 'info', text: `Claiming exited validator bond (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setPublicMsg({ type: 'success', text: `Validator #${id} exited and bonded HMX refunded to your wallet!` });
      await Promise.all([loadPublicValidatorRegistry(publicRegAddr), onRefreshWallet()]);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Claim exit failed.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicAdminUpdatePrice = async (overridePrice?: string) => {
    if (!publicRegAddr) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const targetStr = (overridePrice ?? adminPriceInput).trim();
      const p8 = parseUsd8(targetStr);
      if (p8 <= 0n) throw new Error('Enter a valid HMX price greater than 0.');
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.updateHmxPriceUsd8(p8, { gasPrice });
      setPublicMsg({ type: 'info', text: `Updating on-chain HMX price to $${targetStr} (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setPublicMsg({ type: 'success', text: `On-chain HMX price updated to $${targetStr}!` });
      await loadPublicValidatorRegistry(publicRegAddr);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update HMX price.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicAdminUpdateBond = async () => {
    if (!publicRegAddr) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const b8 = parseUsd8(adminBondInput);
      if (b8 <= 0n) throw new Error('Enter a valid USDT bond amount greater than 0.');
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.updateRequiredBondUsdt8(b8, { gasPrice });
      setPublicMsg({
        type: 'info',
        text: `Updating required bond to $${adminBondInput} USDT (${shortHash(tx.hash)})...`,
      });
      await tx.wait(1);
      setPublicMsg({ type: 'success', text: `Required bond updated to $${adminBondInput} USDT!` });
      await loadPublicValidatorRegistry(publicRegAddr);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update required bond.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handlePublicAdminTogglePause = async () => {
    if (!publicRegAddr) return;
    setPublicMsg(null);
    setPublicBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const nextPaused = !publicRegPaused;
      const reg = new Contract(publicRegAddr, HIMEX_PUBLIC_VALIDATOR_REGISTRY_ABI, signer);
      const tx = await reg.setPaused(nextPaused, { gasPrice });
      setPublicMsg({
        type: 'info',
        text: `${nextPaused ? 'Pausing' : 'Resuming'} public registrations (${shortHash(tx.hash)})...`,
      });
      await tx.wait(1);
      setPublicMsg({
        type: 'success',
        text: `Public validator registrations ${nextPaused ? 'paused' : 'resumed'}!`,
      });
      await loadPublicValidatorRegistry(publicRegAddr);
    } catch (err) {
      setPublicMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to toggle pause state.',
      });
    } finally {
      setPublicBusy(false);
    }
  };

  const handleDeployDelegationVault = async () => {
    setVaultMsg(null);
    setVaultBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const reserveWei = vaultDeployReserve.trim() ? parseEther(vaultDeployReserve.trim()) : 0n;
      setVaultMsg({ type: 'info', text: 'Confirm HimexValidatorDelegation deployment in your wallet...' });
      const factory = new ContractFactory(
        HIMEX_VALIDATOR_DELEGATION_ABI,
        HIMEX_VALIDATOR_DELEGATION_BYTECODE,
        signer
      );
      const deployed = await factory.deploy(TATA_CHAIN_CONFIG.ownerAddress, { value: reserveWei, gasPrice });
      setVaultMsg({
        type: 'info',
        text: `Deploying Delegation Vault (${shortHash(deployed.deploymentTransaction()?.hash ?? '')})...`,
      });
      await deployed.waitForDeployment();
      const addr = await deployed.getAddress();
      saveDelegationAddress(addr);
      setDelegationAddr(addr);
      setVaultMsg({ type: 'success', text: `Delegation Vault deployed at ${addr}!` });
      await Promise.all([loadDelegationVaultOverview(addr), onRefreshWallet()]);
    } catch (err) {
      setVaultMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to deploy Delegation Vault.',
      });
    } finally {
      setVaultBusy(false);
    }
  };

  const handleFundDelegationReserve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!delegationAddr || !isAddress(delegationAddr)) return;
    setVaultMsg(null);
    setVaultBusy(true);
    try {
      const signer = await requireOwnerSigner();
      const gasPrice = await getEffectiveGasPriceWei();
      const vault = new Contract(delegationAddr, HIMEX_VALIDATOR_DELEGATION_ABI, signer);
      const tx = await vault.fundRewardReserve({ value: parseEther(vaultFundReserve.trim() || '0'), gasPrice });
      setVaultMsg({ type: 'info', text: `Funding reward reserve (${shortHash(tx.hash)})...` });
      await tx.wait(1);
      setVaultMsg({ type: 'success', text: `Added ${vaultFundReserve} HMX to reward reserve!` });
      await Promise.all([loadDelegationVaultOverview(delegationAddr), onRefreshWallet()]);
    } catch (err) {
      setVaultMsg({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to fund reward reserve.',
      });
    } finally {
      setVaultBusy(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Beacon Validators Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Proof-of-Stake Validators</h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Synced directly from Lighthouse Consensus Beacon API
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 font-mono tabular-nums whitespace-nowrap">
              {validators.length} validators
            </span>
            <button
              type="button"
              onClick={() => setShowValidatorNodeModal(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap transition-colors"
            >
              <Server className="w-3.5 h-3.5" />
              <span>Validator Node</span>
            </button>
          </div>
        </div>

        <div className="px-4 sm:px-6 py-2.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span>
            Beacon Effective Balance: <span className="font-mono font-semibold text-slate-900">32.00 HMX / validator</span> (Lighthouse mainnet cap · {validators.length * 32} HMX total)
          </span>
          <span>
            Validator Pool Vault (<span className="font-mono">0x0000...8101</span>): <span className="font-mono font-semibold text-teal-800">3,999,999,872 HMX</span> · Owner Premine: <span className="font-mono font-semibold text-slate-900">0 HMX</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
              <tr>
                <th className="py-3 px-3 sm:px-4 font-medium whitespace-nowrap">Index</th>
                <th className="py-3 px-3 sm:px-4 font-medium whitespace-nowrap">BLS Pubkey</th>
                <th className="py-3 px-3 sm:px-4 font-medium text-right whitespace-nowrap">Effective Balance</th>
                <th className="py-3 px-3 sm:px-4 font-medium text-right whitespace-nowrap">Actual Balance</th>
                <th className="py-3 px-3 sm:px-4 font-medium text-right whitespace-nowrap">Slashed</th>
                <th className="py-3 px-3 sm:px-4 font-medium text-right whitespace-nowrap">Status</th>
                <th className="py-3 px-3 sm:px-4 font-medium text-right sticky right-0 bg-slate-50 shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.12)] whitespace-nowrap">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {validators.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-sm text-slate-500">
                    No Beacon Chain validators indexed yet. Connect Lighthouse Beacon API on your node.
                  </td>
                </tr>
              )}
              {validators.map((v) => (
                <tr key={v.validator_index} className="group hover:bg-slate-50">
                  <td className="py-3 px-3 sm:px-4 font-mono tabular-nums font-medium">#{v.validator_index}</td>
                  <td className="py-3 px-3 sm:px-4 font-mono text-xs text-slate-700">{shortHash(v.pubkey, 10, 6)}</td>
                  <td className="py-3 px-3 sm:px-4 text-right font-mono tabular-nums text-xs">
                    {formatGweiBalanceAsTata(v.effective_balance_gwei)}
                  </td>
                  <td className="py-3 px-3 sm:px-4 text-right font-mono tabular-nums text-xs">
                    {formatGweiBalanceAsTata(v.balance_gwei)}
                  </td>
                  <td className="py-3 px-3 sm:px-4 text-right text-xs font-medium">
                    {v.slashed ? <span className="text-red-700">Yes</span> : <span className="text-slate-600">No</span>}
                  </td>
                  <td className="py-3 px-3 sm:px-4 text-right text-xs font-medium whitespace-nowrap">
                    <span className={v.status.startsWith('active') ? 'text-emerald-700' : 'text-amber-700'}>
                      {v.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 sm:px-4 text-right sticky right-0 bg-white group-hover:bg-slate-50 shadow-[-6px_0_10px_-6px_rgba(15,23,42,0.12)]">
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedDelegateValidator({
                          validatorIndex: v.validator_index,
                          pubkey: v.pubkey,
                          status: v.status,
                          actualBalanceGwei: String(v.balance_gwei),
                        })
                      }
                      className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap shrink-0 transition-colors"
                    >
                      Delegate
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Owner-Only Validator Management (Create, Edit, Withdraw, Delete) */}
      {canManageValidators && (
        <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-teal-50 border border-teal-200 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-4 h-4 text-teal-700" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Validator Manager (Owner Only)
                </h2>
                <p className="text-xs text-slate-500">
                  Restricted to owner wallet {shortHash(TATA_CHAIN_CONFIG.ownerAddress, 6, 4)} · Create, Edit, Withdraw &amp; Delete validators on-chain
                </p>
              </div>
            </div>

            {managerAddr && managerOwner && (
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm((v) => !v);
                  setEditingId(null);
                  setWithdrawingId(null);
                  setConfirmDeleteId(null);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-md whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Validator</span>
              </button>
            )}
          </div>

          {!isTataNetwork && (
            <button
              type="button"
              onClick={() => void onSwitchToTataChain()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
            >
              <Network className="w-4 h-4" />
              <span>Switch Wallet to Chain 810161</span>
            </button>
          )}

          {/* Manager Contract Loader / 1-Click Deploy */}
          <div className="flex flex-col md:flex-row md:items-end gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                HimexValidatorManager Contract Address (Owner Only)
              </label>
              <input
                type="text"
                value={managerAddr}
                onChange={(e) => setManagerAddr(e.target.value)}
                placeholder="0x... (Deploy in 1 click or paste existing contract address)"
                className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md"
              />
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <button
                type="button"
                disabled={loadingManager || !managerAddr.trim()}
                onClick={() => void loadValidatorManager()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingManager ? 'animate-spin' : ''}`} />
                <span>Load</span>
              </button>
              <button
                type="button"
                disabled={deployingManager}
                onClick={() => void handleDeployValidatorManager()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{deployingManager ? 'Deploying...' : 'Deploy Manager'}</span>
              </button>
            </div>
          </div>

          {managerMsg && (
            <div
              className={`p-3 rounded-md border text-xs break-all ${
                managerMsg.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                  : managerMsg.type === 'error'
                    ? 'bg-red-50 border-red-200 text-red-700'
                    : 'bg-slate-50 border-slate-200 text-slate-700'
              }`}
            >
              {managerMsg.text}
            </div>
          )}

          {/* Create Validator Form */}
          {showCreateForm && managerOwner && (
            <form
              onSubmit={handleCreateValidator}
              className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3"
            >
              <div className="text-xs font-semibold text-slate-900">Create New Validator</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Validator Name</label>
                  <input
                    type="text"
                    required
                    maxLength={64}
                    placeholder="e.g. HIMEX Validator #5"
                    value={createName}
                    onChange={(e) => setCreateName(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Operator Address</label>
                  <input
                    type="text"
                    required
                    value={createOperator}
                    onChange={(e) => setCreateOperator(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">
                    Stake Amount (HMX)
                  </label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    required
                    value={createStakeTata}
                    onChange={(e) => setCreateStakeTata(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 mb-1">Commission (%)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="50"
                    required
                    value={createCommissionPct}
                    onChange={(e) => setCreateCommissionPct(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 mb-1">
                  BLS Public Key (Optional, 0x...)
                </label>
                <input
                  type="text"
                  placeholder="0x... (optional)"
                  value={createBls}
                  onChange={(e) => setCreateBls(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="submit"
                  disabled={actionBusy}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
                >
                  {actionBusy ? 'Creating...' : 'Confirm Create Validator'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          {/* Managed Validators List with Edit / Withdraw / Delete Buttons */}
          {managerOwner && (
            <div className="space-y-3">
              {managedList.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
                  No managed validators created yet. Click <span className="font-semibold">Create Validator</span> above to launch one.
                </div>
              ) : (
                managedList.map((v) => (
                  <div key={v.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">#{v.id}</span>
                          <span className="text-sm font-semibold text-slate-900">{v.name}</span>
                          <span
                            className={`text-[11px] font-medium ${
                              v.active ? 'text-emerald-700' : 'text-amber-700'
                            }`}
                          >
                            · {v.active ? 'Active' : 'Paused'}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          Op: {shortHash(v.operator, 6, 4)} · Stake:{' '}
                          <span className="font-semibold text-slate-800">
                            {Number(formatEther(v.stakedWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} HMX
                          </span>{' '}
                          · Fee: {(v.commissionBps / 100).toFixed(1)}%
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(editingId === v.id ? null : v.id);
                            setWithdrawingId(null);
                            setConfirmDeleteId(null);
                            setEditName(v.name);
                            setEditOperator(v.operator);
                            setEditBls(v.blsPubkey);
                            setEditCommissionPct((v.commissionBps / 100).toString());
                            setEditActive(v.active);
                            setEditAddStakeTata('');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          disabled={v.stakedWei === 0n}
                          onClick={() => {
                            setWithdrawingId(withdrawingId === v.id ? null : v.id);
                            setEditingId(null);
                            setConfirmDeleteId(null);
                            setWithdrawAmountTata(formatEther(v.stakedWei));
                            setWithdrawRecipient(walletAccount ?? '');
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 disabled:opacity-50 border border-teal-200 rounded"
                        >
                          <ArrowDownToLine className="w-3 h-3" />
                          <span>Withdraw</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setConfirmDeleteId(confirmDeleteId === v.id ? null : v.id);
                            setEditingId(null);
                            setWithdrawingId(null);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>

                    {/* Inline Edit Panel */}
                    {editingId === v.id && (
                      <form onSubmit={handleEditValidator} className="pt-3 border-t border-slate-100 space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">Name</label>
                            <input
                              type="text"
                              required
                              value={editName}
                              onChange={(e) => setEditName(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">Operator</label>
                            <input
                              type="text"
                              required
                              value={editOperator}
                              onChange={(e) => setEditOperator(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">Commission (%)</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="50"
                              required
                              value={editCommissionPct}
                              onChange={(e) => setEditCommissionPct(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              Add Extra Stake (HMX, optional)
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0"
                              placeholder="0"
                              value={editAddStakeTata}
                              onChange={(e) => setEditAddStakeTata(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={editActive}
                              onChange={(e) => setEditActive(e.target.checked)}
                              className="rounded border-slate-300 text-teal-700"
                            />
                            <span>Validator Active</span>
                          </label>
                          <div className="flex gap-2">
                            <button
                              type="submit"
                              disabled={actionBusy}
                              className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded"
                            >
                              {actionBusy ? 'Saving...' : 'Save Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="px-3 py-1.5 text-xs text-slate-600 border border-slate-300 rounded"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      </form>
                    )}

                    {/* Inline Withdraw Panel */}
                    {withdrawingId === v.id && (
                      <form onSubmit={handleWithdrawValidator} className="pt-3 border-t border-slate-100 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              Withdraw Amount (HMX)
                            </label>
                            <input
                              type="number"
                              step="any"
                              min="0.0001"
                              required
                              value={withdrawAmountTata}
                              onChange={(e) => setWithdrawAmountTata(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">
                              Recipient Wallet
                            </label>
                            <input
                              type="text"
                              required
                              value={withdrawRecipient}
                              onChange={(e) => setWithdrawRecipient(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={actionBusy}
                            className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded"
                          >
                            {actionBusy ? 'Withdrawing...' : 'Confirm Withdraw'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setWithdrawingId(null)}
                            className="px-3 py-1.5 text-xs text-slate-600 border border-slate-300 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}

                    {/* Inline Delete Confirm */}
                    {confirmDeleteId === v.id && (
                      <div className="pt-3 border-t border-red-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="text-red-800">
                          Delete validator #{v.id} and refund{' '}
                          <span className="font-mono font-semibold">
                            {Number(formatEther(v.stakedWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} HMX
                          </span>{' '}
                          to your owner wallet?
                        </span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={actionBusy}
                            onClick={() => void handleDeleteValidator(v.id)}
                            className="px-3.5 py-1.5 font-medium text-white bg-red-600 hover:bg-red-700 disabled:opacity-50 rounded"
                          >
                            {actionBusy ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-3 py-1.5 text-slate-600 border border-slate-300 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      )}

      {/* Public Validator Portal — Open to Everyone ($5,500 USDT in native HMX) */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0">
              <Users className="w-4 h-4 text-slate-800" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Public Validator Registration (${formatUsd8(publicRequiredBondUsdt8)} USDT in HMX)
              </h2>
              <p className="text-xs text-slate-500">
                Open to all users · Bond at least ${formatUsd8(publicRequiredBondUsdt8)} USDT worth of native HMX on-chain to register
              </p>
            </div>
          </div>
          {publicRegOwner && (
            <span className={`text-xs font-medium ${publicRegPaused ? 'text-amber-700' : 'text-emerald-700'}`}>
              {publicRegPaused ? 'Registrations Paused' : 'Open for Registration'}
            </span>
          )}
        </div>

        {/* Summary Metrics Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-4 border-b border-slate-100 text-xs">
          <div>
            <div className="text-slate-500">Required Bond (USDT)</div>
            <div className="mt-1 font-mono font-semibold text-sm text-slate-900 tabular-nums">
              ${formatUsd8(publicRequiredBondUsdt8)}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Min Native HMX Stake</div>
            <div className="mt-1 font-mono font-semibold text-sm text-teal-800 tabular-nums">
              {formatWeiCeilDecimals(publicRequiredStakeWei, 4)} HMX
            </div>
          </div>
          <div>
            <div className="text-slate-500">
              {publicRegOwner ? 'Contract HMX Price' : 'Live HMX Price'}
            </div>
            <div className="mt-1 font-mono font-semibold text-sm text-slate-900 tabular-nums">
              ${formatUsd8(publicPriceUsd8)}
              {publicRegOwner && liveHmxPriceUsdt && formatUsd8(parseUsd8(liveHmxPriceUsdt)) !== formatUsd8(publicPriceUsd8) && (
                <span className="ml-1.5 text-[11px] font-normal text-slate-500">
                  (live ${Number(liveHmxPriceUsdt).toFixed(2)})
                </span>
              )}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Unbonding / Registered</div>
            <div className="mt-1 font-mono font-semibold text-sm text-slate-900 tabular-nums">
              {formatDurationLabel(publicUnbondingSec)} · {publicValidators.length}
            </div>
          </div>
        </div>

        {/* Registry Contract Address Loader / 1-Click Owner Deploy */}
        <div className="flex flex-col md:flex-row md:items-end gap-3">
          <div className="flex-1">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              HimexPublicValidatorRegistry Contract Address{' '}
              {discoveringPublicReg && (
                <span className="font-normal text-slate-500">(Auto-detecting on-chain registry...)</span>
              )}
            </label>
            <input
              type="text"
              value={publicRegAddr}
              onChange={(e) => setPublicRegAddr(e.target.value)}
              placeholder={
                isChainOwner
                  ? '0x... (Deploy in 1 click or paste existing registry address)'
                  : 'Auto-detected once deployed by owner (or paste 0x...)'
              }
              className="w-full px-3 py-2 text-xs font-mono bg-slate-50 border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              disabled={loadingPublicReg || !publicRegAddr.trim()}
              onClick={() => {
                setPublicMsg(null);
                void loadPublicValidatorRegistry();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingPublicReg ? 'animate-spin' : ''}`} />
              <span>Load</span>
            </button>
            {publicRegAddr && isAddress(publicRegAddr) && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(publicRegAddr);
                    setCopiedPublicText('addr');
                    setTimeout(() => setCopiedPublicText(null), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
                >
                  {copiedPublicText === 'addr' ? (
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
                    const shareUrl = `${window.location.origin}/?publicValidator=${publicRegAddr}`;
                    void navigator.clipboard?.writeText(shareUrl);
                    setCopiedPublicText('link');
                    setTimeout(() => setCopiedPublicText(null), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap"
                >
                  {copiedPublicText === 'link' ? (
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
            {isChainOwner && (
              <button
                type="button"
                disabled={deployingPublicReg}
                onClick={() => void handleDeployPublicRegistry()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md whitespace-nowrap"
              >
                <Rocket className="w-3.5 h-3.5" />
                <span>{deployingPublicReg ? 'Deploying...' : 'Deploy Public Registry'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Owner-Only Registry Controls */}
        {canAdminPublicReg && publicRegOwner && (
          <div className="p-3.5 rounded-md bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-slate-800">
                Registry Admin Controls (Owner Only)
              </span>
              <button
                type="button"
                disabled={publicBusy}
                onClick={() => void handlePublicAdminTogglePause()}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-slate-800 bg-white hover:bg-slate-100 border border-slate-300 rounded"
              >
                {publicRegPaused ? (
                  <>
                    <PlayCircle className="w-3.5 h-3.5 text-emerald-700" />
                    <span>Resume Registrations</span>
                  </>
                ) : (
                  <>
                    <PauseCircle className="w-3.5 h-3.5 text-amber-700" />
                    <span>Pause Registrations</span>
                  </>
                )}
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    On-Chain HMX Price (USDT)
                  </label>
                  <input
                    type="number"
                    step="0.0001"
                    min="0.0001"
                    value={adminPriceInput}
                    onChange={(e) => setAdminPriceInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <button
                  type="button"
                  disabled={publicBusy}
                  onClick={() => void handlePublicAdminUpdatePrice()}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded whitespace-nowrap"
                >
                  Update Price
                </button>
                <button
                  type="button"
                  disabled={publicBusy}
                  onClick={() => void handlePublicAdminUpdatePrice(liveHmxPriceUsdt)}
                  className="px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded whitespace-nowrap"
                >
                  Sync ${Number(liveHmxPriceUsdt).toFixed(2)}
                </button>
              </div>
              <div className="flex items-end gap-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-medium text-slate-600 mb-1">
                    Required Bond (USDT)
                  </label>
                  <input
                    type="number"
                    step="1"
                    min="1"
                    value={adminBondInput}
                    onChange={(e) => setAdminBondInput(e.target.value)}
                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <button
                  type="button"
                  disabled={publicBusy}
                  onClick={() => void handlePublicAdminUpdateBond()}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded whitespace-nowrap"
                >
                  Update Bond
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Normal User Registration Form */}
        <form onSubmit={handlePublicRegister} className="p-4 rounded-lg bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900">
              Become a Public Validator (Min {formatWeiCeilDecimals(publicRequiredStakeWei, 4)} HMX)
            </span>
            <button
              type="button"
              onClick={() => {
                setPubRegStakeHmx(formatWeiCeilDecimals(publicRequiredStakeWei, 6));
                setPubStakeEditedManually(false);
              }}
              className="text-[11px] font-medium text-teal-700 hover:underline"
            >
              Use exact minimum
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Validator Name</label>
              <input
                type="text"
                required
                maxLength={64}
                placeholder="e.g. Community Node #1"
                value={pubRegName}
                onChange={(e) => setPubRegName(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                Stake Amount (Native HMX)
              </label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={pubRegStakeHmx}
                onChange={(e) => {
                  setPubRegStakeHmx(e.target.value);
                  setPubStakeEditedManually(true);
                }}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">Commission (%)</label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="50"
                required
                value={pubRegCommissionPct}
                onChange={(e) => setPubRegCommissionPct(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">
              BLS Public Key (Optional, 0x...)
            </label>
            <input
              type="text"
              placeholder="0x... (optional for consensus node mapping)"
              value={pubRegBls}
              onChange={(e) => setPubRegBls(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-md"
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-[11px] text-slate-500">
              {publicRegOwner
                ? `Total bonded across public validators: ${Number(formatEther(publicTotalStakedWei)).toLocaleString(undefined, { maximumFractionDigits: 4 })} HMX`
                : isChainOwner
                  ? 'Click "Deploy Public Registry" above once to activate normal-user registrations.'
                  : 'Waiting for chain owner to deploy HimexPublicValidatorRegistry.'}
            </span>
            {!walletAccount ? (
              <button
                type="button"
                onClick={onOpenWalletModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Connect Wallet to Register</span>
              </button>
            ) : !isTataNetwork ? (
              <button
                type="button"
                onClick={() => void onSwitchToTataChain()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-amber-600 hover:bg-amber-700 rounded-md"
              >
                <Network className="w-3.5 h-3.5" />
                <span>Switch to Chain 810161</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={publicBusy || !publicRegOwner || publicRegPaused}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>
                  {publicBusy
                    ? 'Submitting...'
                    : `Register Validator (${formatWeiCeilDecimals(publicRequiredStakeWei, 2)} HMX min)`}
                </span>
              </button>
            )}
          </div>
        </form>

        {publicMsg && (
          <div
            className={`p-3 rounded-md border text-xs break-all ${
              publicMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : publicMsg.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {publicMsg.text}
          </div>
        )}

        {/* Registered Public Validators List */}
        {publicRegOwner && (
          <div className="space-y-3">
            {publicValidators.length === 0 ? (
              <div className="p-5 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-lg">
                No public validators registered yet. Be the first to register with $
                {formatUsd8(publicRequiredBondUsdt8)} USDT worth of HMX.
              </div>
            ) : (
              publicValidators.map((v) => {
                const isOp =
                  Boolean(walletAccount) && walletAccount!.toLowerCase() === v.operator.toLowerCase();
                const canEdit = isOp || canAdminPublicReg;
                const nowSec = Math.floor(Date.now() / 1000);
                const exitReady = !v.active && v.exitUnlockAt > 0 && nowSec >= v.exitUnlockAt;
                const usdtVal = (v.stakedWei * publicPriceUsd8) / 10n ** 18n;
                return (
                  <div key={v.id} className="border border-slate-200 rounded-lg p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs text-slate-500">#{v.id}</span>
                          <span className="text-sm font-semibold text-slate-900">{v.name}</span>
                          <span
                            className={`text-[11px] font-medium ${
                              v.active
                                ? 'text-emerald-700'
                                : exitReady
                                  ? 'text-teal-700'
                                  : 'text-amber-700'
                            }`}
                          >
                            · {v.active ? 'Active' : exitReady ? 'Ready to Claim' : 'Unbonding'}
                          </span>
                        </div>
                        <div className="text-xs font-mono text-slate-500">
                          Op: {shortHash(v.operator, 6, 4)} · Bond:{' '}
                          <span className="font-semibold text-slate-800">
                            {Number(formatEther(v.stakedWei)).toLocaleString(undefined, {
                              maximumFractionDigits: 4,
                            })}{' '}
                            HMX
                          </span>{' '}
                          (≈ ${formatUsd8(usdtVal)}) · Fee: {(v.commissionBps / 100).toFixed(1)}%
                        </div>
                        {!v.active && v.exitUnlockAt > 0 && !exitReady && (
                          <div className="flex items-center gap-1 text-[11px] text-amber-700">
                            <Clock className="w-3 h-3" />
                            <span>
                              Unlocks {new Date(v.exitUnlockAt * 1000).toLocaleString()}
                            </span>
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {v.active && !publicRegPaused && (
                          <button
                            type="button"
                            onClick={() => {
                              setPubTopUpId(pubTopUpId === v.id ? null : v.id);
                              setPubEditId(null);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded"
                          >
                            <Plus className="w-3 h-3" />
                            <span>Add Stake</span>
                          </button>
                        )}
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setPubEditId(pubEditId === v.id ? null : v.id);
                              setPubTopUpId(null);
                              setPubEditName(v.name);
                              setPubEditBls(v.blsPubkey);
                              setPubEditCommissionPct((v.commissionBps / 100).toString());
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-300 rounded"
                          >
                            <Pencil className="w-3 h-3" />
                            <span>Edit</span>
                          </button>
                        )}
                        {isOp && v.active && (
                          <button
                            type="button"
                            disabled={publicBusy}
                            onClick={() => void handlePublicRequestExit(v.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 disabled:opacity-50 border border-amber-200 rounded"
                          >
                            <span>Request Exit</span>
                          </button>
                        )}
                        {isOp && !v.active && exitReady && (
                          <button
                            type="button"
                            disabled={publicBusy}
                            onClick={() => void handlePublicClaimExit(v.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded"
                          >
                            <ArrowDownToLine className="w-3 h-3" />
                            <span>Claim Bond</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {pubTopUpId === v.id && (
                      <form onSubmit={handlePublicTopUp} className="pt-3 border-t border-slate-100 flex flex-wrap gap-2 items-end">
                        <div className="w-44">
                          <label className="block text-[11px] font-medium text-slate-700 mb-1">
                            Extra Stake (HMX)
                          </label>
                          <input
                            type="number"
                            step="any"
                            min="0.0001"
                            required
                            value={pubTopUpAmount}
                            onChange={(e) => setPubTopUpAmount(e.target.value)}
                            className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                          />
                        </div>
                        <button
                          type="submit"
                          disabled={publicBusy}
                          className="px-3.5 py-1.5 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded"
                        >
                          {publicBusy ? 'Sending...' : 'Confirm Top Up'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setPubTopUpId(null)}
                          className="px-3 py-1.5 text-xs text-slate-600 border border-slate-300 rounded"
                        >
                          Cancel
                        </button>
                      </form>
                    )}

                    {pubEditId === v.id && (
                      <form onSubmit={handlePublicEdit} className="pt-3 border-t border-slate-100 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">Name</label>
                            <input
                              type="text"
                              required
                              value={pubEditName}
                              onChange={(e) => setPubEditName(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">Commission (%)</label>
                            <input
                              type="number"
                              step="0.1"
                              min="0"
                              max="50"
                              required
                              value={pubEditCommissionPct}
                              onChange={(e) => setPubEditCommissionPct(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-700 mb-1">BLS Pubkey</label>
                            <input
                              type="text"
                              value={pubEditBls}
                              onChange={(e) => setPubEditBls(e.target.value)}
                              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded"
                            />
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            type="submit"
                            disabled={publicBusy}
                            className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded"
                          >
                            {publicBusy ? 'Saving...' : 'Save Changes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPubEditId(null)}
                            className="px-3 py-1.5 text-xs text-slate-600 border border-slate-300 rounded"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {!walletAccount && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <span className="text-slate-600">
            Connect any wallet to register as a Public Validator ($
            {formatUsd8(publicRequiredBondUsdt8)} USDT in HMX). The Owner Manager panel is restricted to{' '}
            <span className="font-mono text-slate-800">{shortHash(TATA_CHAIN_CONFIG.ownerAddress, 6, 4)}</span>.
          </span>
          <button
            type="button"
            onClick={onOpenWalletModal}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md"
          >
            <Wallet className="w-3.5 h-3.5" />
            <span>Connect Wallet</span>
          </button>
        </div>
      )}

      {/* Per-Validator Delegation Vault Portal */}
      <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
        <div className="flex items-center gap-2.5">
          <img
            src={TATA_CHAIN_CONFIG.logoUrl}
            alt="HMX"
            className="w-7 h-7 rounded-full object-cover border border-slate-200 shrink-0"
          />
          <div>
            <h2 className="text-base font-semibold text-slate-900">Validator Delegation Vault</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Click <span className="font-semibold text-slate-700">Delegate</span> next to any validator above to
              Stake, Add Coins, Renew, Unstake, or Claim HMX.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[240px]">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              HimexValidatorDelegation Contract Address{' '}
              {discoveringVault && (
                <span className="font-normal text-slate-500">(Auto-detecting on-chain vault...)</span>
              )}
            </label>
            <input
              type="text"
              value={delegationAddr}
              onChange={(e) => setDelegationAddr(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              placeholder={
                isChainOwner
                  ? '0x... (Deploy below in 1 click or paste existing vault address)'
                  : 'Auto-detected once deployed by owner (or paste 0x...)'
              }
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={!delegationAddr.trim()}
              onClick={() => {
                setVaultMsg(null);
                void loadDelegationVaultOverview();
              }}
              className="px-4 py-2 text-xs font-medium text-slate-800 bg-slate-100 hover:bg-slate-200 disabled:opacity-50 border border-slate-300 rounded-md"
            >
              Load Vault
            </button>
            {delegationAddr && isAddress(delegationAddr) && (
              <>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(delegationAddr);
                    setCopiedVaultText('addr');
                    setTimeout(() => setCopiedVaultText(null), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-md whitespace-nowrap"
                >
                  {copiedVaultText === 'addr' ? (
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
                    const shareUrl = `${window.location.origin}/?delegation=${delegationAddr}`;
                    void navigator.clipboard?.writeText(shareUrl);
                    setCopiedVaultText('link');
                    setTimeout(() => setCopiedVaultText(null), 2000);
                  }}
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-md whitespace-nowrap"
                >
                  {copiedVaultText === 'link' ? (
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

        {isChainOwner && (
          <div className="pt-3 border-t border-slate-100 flex flex-wrap items-end gap-3">
            <div className="w-48">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Initial Reward Reserve (HMX)
              </label>
              <input
                type="number"
                min="0"
                step="any"
                value={vaultDeployReserve}
                onChange={(e) => setVaultDeployReserve(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="button"
              disabled={vaultBusy}
              onClick={() => void handleDeployDelegationVault()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-md"
            >
              <Rocket className="w-3.5 h-3.5" />
              <span>{vaultBusy ? 'Deploying...' : 'Deploy New Delegation Vault'}</span>
            </button>
          </div>
        )}

        {vaultOverview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-3 border-t border-slate-100 text-xs">
            <div>
              <div className="text-slate-500">Total Delegated Stake</div>
              <div className="mt-1 font-mono font-semibold text-sm tabular-nums">
                {vaultOverview.totalStakedTata} HMX
              </div>
            </div>
            <div>
              <div className="text-slate-500">Reward Reserve</div>
              <div className="mt-1 font-mono font-semibold text-sm text-emerald-700 tabular-nums">
                {vaultOverview.rewardReserveTata} HMX
              </div>
            </div>
            <div>
              <div className="text-slate-500">Pending Unstakes</div>
              <div className="mt-1 font-mono font-semibold text-sm tabular-nums">
                {vaultOverview.pendingUnstakeTata} HMX
              </div>
            </div>
            <div>
              <div className="text-slate-500">Reward Rate / Min</div>
              <div className="mt-1 font-mono font-semibold text-sm tabular-nums">
                {vaultOverview.aprPct}% · {vaultOverview.minStakeTata} HMX
              </div>
            </div>
          </div>
        )}

        {isChainOwner && vaultOverview && (
          <form onSubmit={handleFundDelegationReserve} className="pt-3 border-t border-slate-100 flex flex-wrap gap-3 items-end">
            <div className="w-48">
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Fund Reward Reserve (HMX)
              </label>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={vaultFundReserve}
                onChange={(e) => setVaultFundReserve(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
            <button
              type="submit"
              disabled={vaultBusy}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
            >
              Add Reward Reserve
            </button>
          </form>
        )}

        {vaultMsg && (
          <div
            className={`p-3 rounded-md border text-xs break-all ${
              vaultMsg.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : vaultMsg.type === 'error'
                  ? 'bg-red-50 border-red-200 text-red-700'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {vaultMsg.text}
          </div>
        )}
      </div>

      {/* 300-Year, 12s-Block, -10%/3Y Emission Vault (3B Community + 4B Validator + 3B Mining = 10B HMX) */}
      <EmissionVault300YCard
        rpcUrl={effectiveRpcUrl}
        delegationTargetAddr={delegationAddr}
        walletAccount={walletAccount}
        activeProvider={activeProvider}
        isReadOnly={isReadOnly}
        isTataNetwork={isTataNetwork}
        isChainOwner={isChainOwner}
        activeValidatorCount={validators.length}
        getEffectiveGasPriceWei={getEffectiveGasPriceWei}
        onOpenWalletModal={onOpenWalletModal}
        onSwitchToTataChain={onSwitchToTataChain}
        onRefreshWallet={onRefreshWallet}
      />

      {/* Pool 0 Validator Reward Distributor (4B HMX Equal Split + Manual Claim & 24h Auto-Payout) */}
      <ValidatorPoolDistributorCard
        rpcUrl={effectiveRpcUrl}
        walletAccount={walletAccount}
        activeProvider={activeProvider}
        isReadOnly={isReadOnly}
        isTataNetwork={isTataNetwork}
        onOpenWalletModal={onOpenWalletModal}
        onSwitchToTataChain={onSwitchToTataChain}
        onRefreshWallet={onRefreshWallet}
      />

      {/* Per-Validator Delegation Modal */}
      {selectedDelegateValidator && (
        <ValidatorDelegationModal
          target={selectedDelegateValidator}
          delegationAddr={delegationAddr}
          onChangeDelegationAddr={setDelegationAddr}
          rpcUrl={effectiveRpcUrl}
          walletAccount={walletAccount}
          activeProvider={activeProvider}
          isReadOnly={isReadOnly}
          isTataNetwork={isTataNetwork}
          onOpenWalletModal={onOpenWalletModal}
          onSwitchToTataChain={onSwitchToTataChain}
          onRefreshWallet={async () => {
            await Promise.all([onRefreshWallet(), loadDelegationVaultOverview()]);
          }}
          onClose={() => setSelectedDelegateValidator(null)}
        />
      )}

      {/* All-in-One Validator Node Setup Modal */}
      {showValidatorNodeModal && (
        <ValidatorNodeModal onClose={() => setShowValidatorNodeModal(false)} />
      )}
    </div>
  );
}
