import React, { useCallback, useEffect, useState } from 'react';
import {
  BrowserProvider,
  Contract,
  ContractFactory,
  JsonRpcProvider,
  formatEther,
  formatUnits,
  isAddress,
  parseEther,
} from 'ethers';
import {
  Check,
  Copy,
  Flame,
  Gavel,
  RefreshCw,
  Server,
  ShieldCheck,
  Terminal,
  Wallet,
} from 'lucide-react';
import {
  DEFAULT_HMX_LAUNCH_FDV_USD,
  DEFAULT_HMX_REFERENCE_PRICE_USD,
  DEFAULT_EMISSION_VAULT_300Y_ADDRESS,
  EIP1559_FEE_CONFIG,
  EMISSION_300Y_CONFIG,
  PUBLIC_VALIDATOR_REQUIRED_USDT,
  TATA_CHAIN_CONFIG,
  getSavedEndpoints,
  getSavedGovernanceAddress,
  getSavedPublicValidatorAddress,
  saveGovernanceAddress,
} from '../config/chain';
import {
  HIMEX_GOVERNANCE_TIMELOCK_ABI,
  HIMEX_GOVERNANCE_TIMELOCK_BYTECODE,
  HIMEX_GOVERNANCE_TIMELOCK_CODE_HASH,
} from '../contracts/himexGovernanceTimelockArtifact';
import { EthereumProvider } from '../hooks/useMetaMask';
import { TataExplorerClient } from '../services/explorerClient';
import { shortHash } from './Formatters';

interface GovernanceEip1559CardProps {
  client: TataExplorerClient;
  walletAccount: string | null;
  activeProvider: EthereumProvider | null;
  isReadOnly: boolean;
  isTataNetwork: boolean;
  isChainOwner: boolean;
  onOpenWalletModal: () => void;
  onSwitchToTataChain: () => Promise<void> | void;
}

interface ProposalSummary {
  id: number;
  proposer: string;
  target: string;
  valueWei: bigint;
  description: string;
  votingEndsAt: number;
  eta: number;
  forVotes: number;
  againstVotes: number;
  stateIndex: number;
  hasVoted: boolean;
}

const PROPOSAL_STATE_LABELS = [
  'Active',
  'Defeated',
  'Succeeded',
  'Queued',
  'Executed',
  'Canceled',
  'Expired',
] as const;

const PROPOSAL_STATE_STYLE: Record<number, string> = {
  0: 'text-teal-700 bg-teal-50 border-teal-200',
  1: 'text-red-700 bg-red-50 border-red-200',
  2: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  3: 'text-amber-700 bg-amber-50 border-amber-200',
  4: 'text-slate-700 bg-slate-100 border-slate-300',
  5: 'text-slate-500 bg-slate-50 border-slate-200',
  6: 'text-red-700 bg-red-50 border-red-200',
};

function CopyBtn({ value, label = 'Copy' }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  const onCopy = () => {
    void navigator.clipboard?.writeText(value);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1400);
  };

  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 hover:text-slate-900 bg-white hover:bg-slate-100 border border-slate-200 rounded transition-colors whitespace-nowrap shrink-0"
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
      <span>{copied ? 'Copied' : label}</span>
    </button>
  );
}

export function GovernanceEip1559Card({
  client,
  walletAccount,
  activeProvider,
  isReadOnly,
  isTataNetwork,
  isChainOwner,
  onOpenWalletModal,
  onSwitchToTataChain,
}: GovernanceEip1559CardProps) {
  // Live EIP-1559 RPC snapshot
  const [liveBlockNum, setLiveBlockNum] = useState<number | null>(null);
  const [liveBaseFeeGwei, setLiveBaseFeeGwei] = useState<string>(EIP1559_FEE_CONFIG.initialBaseFeeGwei);
  const [liveTransferFeeHmx, setLiveTransferFeeHmx] = useState<string>(EIP1559_FEE_CONFIG.estimatedTransferFeeHmx);
  const [liveRequiredTxPerBlock, setLiveRequiredTxPerBlock] = useState<number>(EMISSION_300Y_CONFIG.txReqBase);
  const [rpcError, setRpcError] = useState<string | null>(null);

  // Governance contract address & on-chain state
  const [govAddrInput, setGovAddrInput] = useState<string>(() => getSavedGovernanceAddress());
  const [govAddr, setGovAddr] = useState<string>(() => getSavedGovernanceAddress());
  const [govMembers, setGovMembers] = useState<string[]>([]);
  const [govQuorum, setGovQuorum] = useState<number>(0);
  const [govVotingHours, setGovVotingHours] = useState<number>(24);
  const [govTimelockHours, setGovTimelockHours] = useState<number>(24);
  const [govProposalCount, setGovProposalCount] = useState<number>(0);
  const [proposals, setProposals] = useState<ProposalSummary[]>([]);
  const [govLoading, setGovLoading] = useState(false);
  const [govStatus, setGovStatus] = useState<{ kind: 'ok' | 'err' | 'info'; text: string } | null>(null);

  // Deploy form
  const [deployMembersRaw, setDeployMembersRaw] = useState<string>(
    walletAccount && isAddress(walletAccount) ? walletAccount : TATA_CHAIN_CONFIG.ownerAddress
  );
  const [deployQuorum, setDeployQuorum] = useState('1');
  const [deployVotingHours, setDeployVotingHours] = useState('24');
  const [deployTimelockHours, setDeployTimelockHours] = useState('24');
  const [deploying, setDeploying] = useState(false);

  // Propose form
  const [propTarget, setPropTarget] = useState(DEFAULT_EMISSION_VAULT_300Y_ADDRESS);
  const [propData, setPropData] = useState('0x');
  const [propValueHmx, setPropValueHmx] = useState('0');
  const [propDesc, setPropDesc] = useState('');
  const [actionBusy, setActionBusy] = useState<string | null>(null);

  const createRpcProvider = useCallback(() => {
    const { rpcUrl } = getSavedEndpoints();
    return new JsonRpcProvider(rpcUrl || TATA_CHAIN_CONFIG.rpcUrl, TATA_CHAIN_CONFIG.chainIdDecimal, {
      staticNetwork: true,
    });
  }, []);

  const loadLiveFees = useCallback(async () => {
    setRpcError(null);
    try {
      const provider = createRpcProvider();
      const vault = new Contract(
        DEFAULT_EMISSION_VAULT_300Y_ADDRESS,
        ['function requiredTxCount(uint8 pool) view returns (uint256)'],
        provider
      );
      const [latest, reqTx] = await Promise.all([
        provider.getBlock('latest'),
        vault.requiredTxCount(0).catch(() => BigInt(EMISSION_300Y_CONFIG.txReqBase)) as Promise<bigint>,
      ]);
      if (latest) {
        setLiveBlockNum(latest.number);
        const baseFeeWei = latest.baseFeePerGas ?? BigInt(EIP1559_FEE_CONFIG.initialBaseFeeWei);
        setLiveBaseFeeGwei(formatUnits(baseFeeWei, 'gwei'));
        setLiveTransferFeeHmx(formatEther(baseFeeWei * BigInt(EIP1559_FEE_CONFIG.standardTransferGas)));
      }
      if (reqTx > 0n) {
        setLiveRequiredTxPerBlock(Number(reqTx));
      }
    } catch {
      setRpcError('Live RPC temporarily unreachable — showing configured genesis EIP-1559 parameters.');
    }
  }, [createRpcProvider]);

  const loadGovernance = useCallback(
    async (targetAddr: string) => {
      if (!targetAddr || !isAddress(targetAddr)) {
        setGovMembers([]);
        setProposals([]);
        return;
      }
      setGovLoading(true);
      try {
        const provider = createRpcProvider();
        const code = await provider.getCode(targetAddr);
        if (!code || code === '0x') {
          setGovStatus({ kind: 'err', text: 'No contract bytecode found at this address on Chain 810161.' });
          setGovMembers([]);
          setProposals([]);
          return;
        }
        const gov = new Contract(targetAddr, HIMEX_GOVERNANCE_TIMELOCK_ABI, provider);
        const [members, quorum, votingSec, timelockSec, count] = await Promise.all([
          gov.getMembers() as Promise<string[]>,
          gov.quorum() as Promise<bigint>,
          gov.votingPeriod() as Promise<bigint>,
          gov.timelockDelay() as Promise<bigint>,
          gov.proposalCount() as Promise<bigint>,
        ]);
        setGovMembers(members);
        setGovQuorum(Number(quorum));
        setGovVotingHours(Math.round(Number(votingSec) / 3600));
        setGovTimelockHours(Math.round(Number(timelockSec) / 3600));
        const total = Number(count);
        setGovProposalCount(total);

        const loaded: ProposalSummary[] = [];
        const startId = Math.max(1, total - 9);
        for (let id = total; id >= startId; id--) {
          const [p, st, voted] = await Promise.all([
            gov.getProposal(id),
            gov.state(id) as Promise<bigint>,
            walletAccount && isAddress(walletAccount)
              ? (gov.hasVoted(id, walletAccount) as Promise<boolean>)
              : Promise.resolve(false),
          ]);
          loaded.push({
            id: Number(p.id),
            proposer: p.proposer,
            target: p.target,
            valueWei: BigInt(p.value),
            description: p.description,
            votingEndsAt: Number(p.votingEndsAt),
            eta: Number(p.eta),
            forVotes: Number(p.forVotes),
            againstVotes: Number(p.againstVotes),
            stateIndex: Number(st),
            hasVoted: voted,
          });
        }
        setProposals(loaded);
      } catch (err) {
        setGovStatus({
          kind: 'err',
          text: err instanceof Error ? err.message : 'Failed to read Governance contract state.',
        });
      } finally {
        setGovLoading(false);
      }
    },
    [createRpcProvider, walletAccount]
  );

  useEffect(() => {
    void loadLiveFees();
    if (govAddr && isAddress(govAddr)) {
      void loadGovernance(govAddr);
    }
  }, [govAddr, loadGovernance, loadLiveFees]);

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = govAddrInput.trim();
    if (cleaned && !isAddress(cleaned)) {
      setGovStatus({ kind: 'err', text: 'Enter a valid 0x contract address.' });
      return;
    }
    saveGovernanceAddress(cleaned);
    setGovAddr(cleaned);
    setGovStatus(cleaned ? { kind: 'info', text: `Connected Governance contract ${shortHash(cleaned)}.` } : null);
  };

  const handleDeployGovernance = async (e: React.FormEvent) => {
    e.preventDefault();
    setGovStatus(null);
    if (!walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    const members = deployMembersRaw
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (members.length === 0 || members.some((m) => !isAddress(m))) {
      setGovStatus({ kind: 'err', text: 'Enter one or more valid 0x member addresses separated by commas.' });
      return;
    }
    const quorumNum = Math.floor(Number(deployQuorum));
    const votingHours = Number(deployVotingHours);
    const timelockHours = Number(deployTimelockHours);
    if (!Number.isInteger(quorumNum) || quorumNum < 1 || quorumNum > members.length) {
      setGovStatus({ kind: 'err', text: `Quorum must be between 1 and ${members.length}.` });
      return;
    }
    if (votingHours < 1 || votingHours > 720 || timelockHours < 1 || timelockHours > 720) {
      setGovStatus({ kind: 'err', text: 'Voting and timelock durations must be between 1 and 720 hours.' });
      return;
    }

    setDeploying(true);
    try {
      if (!isTataNetwork) await onSwitchToTataChain();
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const factory = new ContractFactory(
        HIMEX_GOVERNANCE_TIMELOCK_ABI,
        HIMEX_GOVERNANCE_TIMELOCK_BYTECODE,
        signer
      );
      const contract = await factory.deploy(
        members,
        BigInt(quorumNum),
        BigInt(Math.round(votingHours * 3600)),
        BigInt(Math.round(timelockHours * 3600))
      );
      await contract.waitForDeployment();
      const deployedAddr = await contract.getAddress();
      saveGovernanceAddress(deployedAddr);
      setGovAddrInput(deployedAddr);
      setGovAddr(deployedAddr);
      setGovStatus({
        kind: 'ok',
        text: `Deployed HimexGovernanceTimelock at ${deployedAddr}. Now transfer Vault/Registry ownership to this address.`,
      });
    } catch (err) {
      setGovStatus({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Governance deployment failed.',
      });
    } finally {
      setDeploying(false);
    }
  };

  const handlePropose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!govAddr || !isAddress(govAddr)) return;
    if (!walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    if (!isAddress(propTarget.trim())) {
      setGovStatus({ kind: 'err', text: 'Enter a valid target contract address.' });
      return;
    }
    const cleanData = propData.trim() || '0x';
    if (!/^0x([0-9a-fA-F]{2})*$/.test(cleanData)) {
      setGovStatus({ kind: 'err', text: 'Calldata must be valid even-length hex starting with 0x.' });
      return;
    }
    if (!propDesc.trim()) {
      setGovStatus({ kind: 'err', text: 'Enter a clear proposal description.' });
      return;
    }

    setActionBusy('propose');
    setGovStatus(null);
    try {
      if (!isTataNetwork) await onSwitchToTataChain();
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const gov = new Contract(govAddr, HIMEX_GOVERNANCE_TIMELOCK_ABI, signer);
      const trimmedVal = propValueHmx.trim() || '0';
      const valueWei = Number(trimmedVal) > 0 ? parseEther(trimmedVal) : 0n;
      const tx = await gov.propose(propTarget.trim(), valueWei, cleanData, propDesc.trim());
      await tx.wait();
      setPropDesc('');
      setGovStatus({ kind: 'ok', text: `Proposal submitted (${shortHash(tx.hash)}).` });
      await loadGovernance(govAddr);
    } catch (err) {
      setGovStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Proposal failed.' });
    } finally {
      setActionBusy(null);
    }
  };

  const runProposalAction = async (id: number, action: 'for' | 'against' | 'queue' | 'execute') => {
    if (!govAddr || !walletAccount || !activeProvider || isReadOnly) {
      onOpenWalletModal();
      return;
    }
    setActionBusy(`${id}:${action}`);
    setGovStatus(null);
    try {
      if (!isTataNetwork) await onSwitchToTataChain();
      const provider = new BrowserProvider(activeProvider);
      const signer = await provider.getSigner();
      const gov = new Contract(govAddr, HIMEX_GOVERNANCE_TIMELOCK_ABI, signer);
      const tx =
        action === 'for'
          ? await gov.castVote(id, true)
          : action === 'against'
            ? await gov.castVote(id, false)
            : action === 'queue'
              ? await gov.queue(id)
              : await gov.execute(id);
      await tx.wait();
      setGovStatus({ kind: 'ok', text: `Action "${action}" confirmed for Proposal #${id} (${shortHash(tx.hash)}).` });
      await loadGovernance(govAddr);
    } catch (err) {
      setGovStatus({ kind: 'err', text: err instanceof Error ? err.message : 'Transaction failed.' });
    } finally {
      setActionBusy(null);
    }
  };

  const isMemberWallet =
    Boolean(walletAccount) &&
    govMembers.some((m) => m.toLowerCase() === walletAccount!.toLowerCase());

  const validatorBondHmx = Math.ceil(
    PUBLIC_VALIDATOR_REQUIRED_USDT / Number(DEFAULT_HMX_REFERENCE_PRICE_USD)
  );
  const savedRegistryAddr = getSavedPublicValidatorAddress();
  const displayGovAddr = govAddr && isAddress(govAddr) ? govAddr : '<DEPLOYED_GOVERNANCE_ADDRESS>';

  // Zero-tab, mobile Termux-safe server connection commands
  const step1EnvSnippet = `cd ~/HIMEX-Smart-Chain
git stash && git pull origin main
nano .env
# Set your real fee-recipient wallet address (never share private keys):
# HIMEX_VALIDATOR_OPS_ADDR=0xYOUR_REAL_VALIDATOR_FEE_WALLET`;

  const step2UpdateSnippet = `cd ~/HIMEX-Smart-Chain && npm install --legacy-peer-deps && npm run build && sudo cp -r ~/HIMEX-Smart-Chain/dist /opt/himex/dist && sudo chmod -R a+rX /opt/himex/dist && sudo nginx -t && sudo systemctl reload nginx`;

  const step3RestartFeeSnippet = `cd ~/HIMEX-Smart-Chain && docker compose -f docker-compose.yml -f docker-compose.lowmem.yml up -d --build explorer-api lighthouse-bn lighthouse-vc`;

  const step4DbPriceSnippet = `docker exec -it himex-postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "UPDATE chain_gas_config SET transfer_fee_usdt = 0.000001, hmx_price_usdt = 0.00100000, updated_at = NOW() WHERE id = 1;"'`;

  const step5VerifySnippet = `curl -sS -X POST https://rpchimex.duckdns.org/rpc -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","method":"eth_getBlockByNumber","params":["latest",false],"id":1}' | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8')); console.log('block:', parseInt(d.result.number,16), 'baseFeeGwei:', Number(BigInt(d.result.baseFeePerGas))/1e9);"`

  return (
    <div className="space-y-6">
      {/* 1. Launch Reference Price & EIP-1559 Fee Model */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Launch Price ($0.001) &amp; ETH EIP-1559 Fee Model (Unmodified Geth)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                {EIP1559_FEE_CONFIG.client} · Base Fee is automatically burned every block; Priority Tip goes straight to the Validator&apos;s fee-recipient.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void loadLiveFees()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Check Live RPC</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
            <div className="text-[11px] text-slate-500">Launch Reference Price</div>
            <div className="mt-1 text-lg font-mono font-bold text-slate-900 tabular-nums">
              ${DEFAULT_HMX_REFERENCE_PRICE_USD} / HMX
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-600">
              FDV: ${(DEFAULT_HMX_LAUNCH_FDV_USD / 1_000_000).toFixed(0)}M (10B fixed)
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
            <div className="text-[11px] text-slate-500">Live Base Fee (Burned)</div>
            <div className="mt-1 text-lg font-mono font-bold text-teal-800 tabular-nums">
              {Number(liveBaseFeeGwei).toLocaleString(undefined, { maximumFractionDigits: 4 })} Gwei
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-600">
              {liveBlockNum !== null ? `Block #${liveBlockNum.toLocaleString()}` : 'Genesis default'}
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
            <div className="text-[11px] text-slate-500">Est. Standard Transfer (21k gas)</div>
            <div className="mt-1 text-lg font-mono font-bold text-slate-900 tabular-nums">
              {Number(liveTransferFeeHmx).toFixed(6)} HMX
            </div>
            <div className="mt-0.5 text-[11px] font-mono text-slate-600">
              ≈ ${(Number(liveTransferFeeHmx) * Number(DEFAULT_HMX_REFERENCE_PRICE_USD)).toFixed(8)} at $0.001
            </div>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
            <div className="text-[11px] text-slate-500">Validator Bond (${PUBLIC_VALIDATOR_REQUIRED_USDT.toLocaleString()})</div>
            <div className="mt-1 text-lg font-mono font-bold text-slate-900 tabular-nums">
              {validatorBondHmx.toLocaleString()} HMX
            </div>
            <div className="mt-0.5 text-[11px] text-slate-600">
              At ${DEFAULT_HMX_REFERENCE_PRICE_USD}/HMX reference
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs pt-1">
          <div className="border border-slate-200 rounded-md p-3.5 space-y-1">
            <div className="font-semibold text-slate-900">1. Base Fee → Burned Automatically</div>
            <p className="text-slate-600 leading-relaxed">
              Every transaction&apos;s EIP-1559 Base Fee is destroyed permanently by unmodified <span className="font-mono">go-ethereum</span>. Zero custom fork or hardfork risk — circulating supply gently shrinks with usage.
            </p>
          </div>
          <div className="border border-slate-200 rounded-md p-3.5 space-y-1">
            <div className="font-semibold text-slate-900">2. Priority Fee (Tip) → Validator Fee-Recipient</div>
            <p className="text-slate-600 leading-relaxed">
              Set <span className="font-mono text-slate-800">HIMEX_VALIDATOR_OPS_ADDR</span> in your VPS <span className="font-mono">.env</span> so tips go to your real wallet instead of the unowned default placeholder <span className="font-mono">0x7a7a...0005</span>.
            </p>
          </div>
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-md p-4 space-y-2.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="font-semibold text-slate-900">
              3. On-Chain Transaction Scaling Rule (+1 tx/block every 10 days) &amp; Dynamic Fee Adjustment
            </div>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-teal-50 text-teal-800 border border-teal-200">
              Live Required: {liveRequiredTxPerBlock.toLocaleString()} tx/block
            </span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            Genesis Vault <span className="font-mono text-slate-800">0x0000...8101</span> enforces{' '}
            <span className="font-mono text-slate-800">requiredTxCount = 1 + floor(elapsedSeconds / 10 days)</span>. Default target fee is set low at{' '}
            <span className="font-mono text-slate-800">$0.000001</span> USDT (<span className="font-mono text-slate-800">0.001 HMX</span> at $0.001/HMX); on-chain EIP-1559 Base Fee automatically adjusts by up to{' '}
            <span className="font-mono text-slate-800">±12.5%</span> per block based on transaction demand.
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 font-mono text-[11px]">
            {[
              { label: 'Day 0–9', val: `${EMISSION_300Y_CONFIG.txReqBase} tx` },
              { label: 'Day 10', val: '2 tx' },
              { label: 'Year 1', val: `${EMISSION_300Y_CONFIG.txReqYear1} tx` },
              { label: 'Year 10', val: `${EMISSION_300Y_CONFIG.txReqYear10.toLocaleString()} tx` },
              { label: 'Year 100', val: `${EMISSION_300Y_CONFIG.txReqYear100.toLocaleString()} tx` },
              { label: 'Year 300', val: `${EMISSION_300Y_CONFIG.txReqYear300.toLocaleString()} tx` },
            ].map((m) => (
              <div key={m.label} className="bg-white border border-slate-200 rounded px-2.5 py-1.5 text-center">
                <div className="text-[10px] text-slate-500">{m.label}</div>
                <div className="font-semibold text-slate-900">{m.val}</div>
              </div>
            ))}
          </div>
        </div>

        {rpcError && <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded p-2.5">{rpcError}</div>}
      </section>

      {/* 2. On-Chain Governance + Timelock Console */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-teal-700 text-white flex items-center justify-center shrink-0">
              <Gavel className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                On-Chain Governance + Timelock (HimexGovernanceTimelock.sol)
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Multi-member voting &amp; mandatory timelock delay on unmodified <span className="font-mono">go-ethereum</span>. Code hash:{' '}
                <span className="font-mono text-slate-800">{shortHash(HIMEX_GOVERNANCE_TIMELOCK_CODE_HASH)}</span>
              </p>
            </div>
          </div>
          {govAddr && isAddress(govAddr) && (
            <button
              type="button"
              onClick={() => void loadGovernance(govAddr)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-md"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${govLoading ? 'animate-spin' : ''}`} />
              <span>Reload State</span>
            </button>
          )}
        </div>

        {/* Connect existing address */}
        <form onSubmit={handleSaveAddress} className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            placeholder="Paste deployed HimexGovernanceTimelock address (0x...)"
            value={govAddrInput}
            onChange={(e) => setGovAddrInput(e.target.value)}
            className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
          />
          <button
            type="submit"
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap"
          >
            Connect Contract
          </button>
        </form>

        {govStatus && (
          <div
            className={`text-xs rounded-md p-3 border ${
              govStatus.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : govStatus.kind === 'err'
                  ? 'bg-red-50 border-red-200 text-red-800'
                  : 'bg-slate-50 border-slate-200 text-slate-700'
            }`}
          >
            {govStatus.text}
          </div>
        )}

        {/* Active Governance State */}
        {govMembers.length > 0 && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-[11px] text-slate-500">Members</div>
                <div className="mt-0.5 text-base font-mono font-semibold text-slate-900">{govMembers.length}</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-[11px] text-slate-500">Quorum Required</div>
                <div className="mt-0.5 text-base font-mono font-semibold text-slate-900">{govQuorum} YES</div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-[11px] text-slate-500">Voting / Timelock</div>
                <div className="mt-0.5 text-base font-mono font-semibold text-slate-900">
                  {govVotingHours}h / {govTimelockHours}h
                </div>
              </div>
              <div className="bg-slate-50 border border-slate-200 rounded p-3">
                <div className="text-[11px] text-slate-500">Proposals</div>
                <div className="mt-0.5 text-base font-mono font-semibold text-slate-900">{govProposalCount}</div>
              </div>
            </div>

            {/* Propose form (for members) */}
            {isMemberWallet && (
              <form onSubmit={handlePropose} className="border border-slate-200 rounded-md p-4 space-y-3 bg-slate-50/60">
                <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-teal-700" />
                  <span>Create Governance Proposal</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">Target Contract</label>
                    <input
                      type="text"
                      value={propTarget}
                      onChange={(e) => setPropTarget(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-600 mb-1">HMX Value (optional)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={propValueHmx}
                      onChange={(e) => setPropValueHmx(e.target.value)}
                      className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">Description</label>
                  <input
                    type="text"
                    placeholder="e.g. Update validator quorum to 2"
                    value={propDesc}
                    onChange={(e) => setPropDesc(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-600 mb-1">ABI Calldata (0x...)</label>
                  <input
                    type="text"
                    value={propData}
                    onChange={(e) => setPropData(e.target.value)}
                    className="w-full px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded"
                  />
                </div>
                <button
                  type="submit"
                  disabled={actionBusy === 'propose'}
                  className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md"
                >
                  {actionBusy === 'propose' ? 'Submitting...' : 'Submit Proposal'}
                </button>
              </form>
            )}

            {/* Proposal list */}
            {proposals.length > 0 && (
              <div className="space-y-2.5">
                {proposals.map((p) => (
                  <div key={p.id} className="border border-slate-200 rounded-md p-3.5 text-xs space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-900">
                        #{p.id} · {p.description}
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-medium rounded border ${
                          PROPOSAL_STATE_STYLE[p.stateIndex] ?? PROPOSAL_STATE_STYLE[0]
                        }`}
                      >
                        {PROPOSAL_STATE_LABELS[p.stateIndex] ?? 'Unknown'}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-600 flex flex-wrap gap-x-4 gap-y-1">
                      <span>Target: {shortHash(p.target)}</span>
                      <span>FOR: {p.forVotes}</span>
                      <span>AGAINST: {p.againstVotes}</span>
                      {p.eta > 0 && <span>ETA: {new Date(p.eta * 1000).toLocaleString()}</span>}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {p.stateIndex === 0 && isMemberWallet && !p.hasVoted && (
                        <>
                          <button
                            type="button"
                            disabled={actionBusy !== null}
                            onClick={() => void runProposalAction(p.id, 'for')}
                            className="px-3 py-1 text-[11px] font-medium text-white bg-emerald-700 hover:bg-emerald-800 rounded"
                          >
                            Vote YES
                          </button>
                          <button
                            type="button"
                            disabled={actionBusy !== null}
                            onClick={() => void runProposalAction(p.id, 'against')}
                            className="px-3 py-1 text-[11px] font-medium text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 rounded"
                          >
                            Vote NO
                          </button>
                        </>
                      )}
                      {p.stateIndex === 2 && (
                        <button
                          type="button"
                          disabled={actionBusy !== null}
                          onClick={() => void runProposalAction(p.id, 'queue')}
                          className="px-3 py-1 text-[11px] font-medium text-white bg-amber-600 hover:bg-amber-700 rounded"
                        >
                          Queue (Start Timelock)
                        </button>
                      )}
                      {p.stateIndex === 3 && isMemberWallet && (
                        <button
                          type="button"
                          disabled={actionBusy !== null}
                          onClick={() => void runProposalAction(p.id, 'execute')}
                          className="px-3 py-1 text-[11px] font-medium text-white bg-slate-900 hover:bg-slate-800 rounded"
                        >
                          Execute
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Deploy New Governance Contract */}
        <form onSubmit={handleDeployGovernance} className="border-t border-slate-200 pt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs font-semibold text-slate-900">
              Deploy New HimexGovernanceTimelock Contract (Chain 810161)
            </div>
            {!walletAccount && (
              <button
                type="button"
                onClick={onOpenWalletModal}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:underline"
              >
                <Wallet className="w-3.5 h-3.5" />
                <span>Connect Wallet</span>
              </button>
            )}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-slate-600 mb-1">
                Initial Governance Members (comma-separated 0x addresses)
              </label>
              <input
                type="text"
                value={deployMembersRaw}
                onChange={(e) => setDeployMembersRaw(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-md"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Quorum</label>
                <input
                  type="number"
                  min="1"
                  value={deployQuorum}
                  onChange={(e) => setDeployQuorum(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Vote (hrs)</label>
                <input
                  type="number"
                  min="1"
                  max="720"
                  value={deployVotingHours}
                  onChange={(e) => setDeployVotingHours(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-600 mb-1">Delay (hrs)</label>
                <input
                  type="number"
                  min="1"
                  max="720"
                  value={deployTimelockHours}
                  onChange={(e) => setDeployTimelockHours(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono border border-slate-300 rounded-md"
                />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] text-slate-500">
              After deploying, transfer ownership of <span className="font-mono">0x0000...8101</span>{savedRegistryAddr ? ` & Registry (${shortHash(savedRegistryAddr)})` : ' & Registry'} from <span className="font-mono">0x3f48...1556</span> to the Governance contract.
              {isChainOwner ? ' (Connected wallet is current owner.)' : ''}
            </span>
            <button
              type="submit"
              disabled={deploying}
              className="px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-md whitespace-nowrap"
            >
              {deploying ? 'Deploying...' : 'Deploy Governance'}
            </button>
          </div>
        </form>
      </section>

      {/* 3. Server Connection & Fee-Recipient Setup Guide */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 sm:p-6 space-y-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-lg bg-slate-900 text-white flex items-center justify-center shrink-0">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Connect &amp; Apply on Your VPS Server (Zero Chain Reset · Geth Stays Running)
            </h2>
            <p className="text-xs text-slate-600 mt-0.5">
              Single-line Termux-safe commands to update the live website, set your real Validator fee-recipient wallet, switch the reference price to <span className="font-mono">$0.001</span>, and verify live EIP-1559 Base Fee.
            </p>
          </div>
        </div>

        {[
          {
            title: 'Step 1 — Pull code & set your real fee-recipient wallet in .env',
            code: step1EnvSnippet,
          },
          {
            title: 'Step 2 — Rebuild website & publish to /opt/himex/dist (single line)',
            code: step2UpdateSnippet,
          },
          {
            title: 'Step 3 — Apply fee-recipient & price config (keeps geth running)',
            code: step3RestartFeeSnippet,
          },
          {
            title: 'Step 4 — Update PostgreSQL low fee ($0.000001) & price ($0.001/HMX)',
            code: step4DbPriceSnippet,
          },
          {
            title: 'Step 5 — Verify live block & EIP-1559 Base Fee on RPC',
            code: step5VerifySnippet,
          },
        ].map((block) => (
          <div key={block.title} className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-xs font-medium text-slate-800">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-teal-700" />
                {block.title}
              </span>
              <CopyBtn value={block.code} label="Copy" />
            </div>
            <pre className="bg-slate-900 text-slate-100 rounded-md p-3.5 text-xs font-mono leading-relaxed overflow-x-auto whitespace-pre">
              {block.code}
            </pre>
          </div>
        ))}

        <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-1">
          <div className="font-semibold text-slate-900">Linking Your Deployed Governance Contract to the Live Site</div>
          <p>
            Once deployed above, copy the Governance address <span className="font-mono text-slate-800">{displayGovAddr}</span> and add{' '}
            <span className="font-mono text-slate-800">VITE_HIMEX_GOVERNANCE_ADDRESS={displayGovAddr}</span> in your VPS <span className="font-mono">.env</span> before running Step 2 so every visitor sees the live Governance contract automatically.
          </p>
        </div>
      </section>
    </div>
  );
}
